const catalogRange = "Stickers!A2:E";
const ids = /^[A-Za-z0-9_-]{1,128}$/;
const formats = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const limit = 5 * 1024 * 1024;
const enc = new TextEncoder();
let tokenCache;
let catalogCache;

function b64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}
async function accessToken(env) {
  if (tokenCache?.email === env.GOOGLE_CLIENT_EMAIL && tokenCache.until > Date.now()) return tokenCache.value;
  const now = Math.floor(Date.now()/1000);
  const endpoint = "https://oauth2.googleapis.com/token";
  const header = { alg: "RS256", typ: "JWT" };
  const claims = { iss: env.GOOGLE_CLIENT_EMAIL, aud: endpoint, iat: now, exp: now + 3600,
    scope: "https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/drive.readonly" };
  const assertion = [header, claims].map(v => b64url(enc.encode(JSON.stringify(v)))).join(".");
  const pem = env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n").replace(/-----[^-]+-----|\s/g, "");
  const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
    {name: "RSASSA-PKCS1-v1_5", hash: "SHA-256"}, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(assertion));
  const res = await fetch(endpoint, { method:"POST", redirect:"manual",
    body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer", assertion:assertion+"."+b64url(new Uint8Array(sig))}) });
  if (!res.ok) throw Error("Google authentication failed");
  const json = await res.json();
  if (!json.access_token) throw Error("Google token missing");
  tokenCache = {email:env.GOOGLE_CLIENT_EMAIL, value:json.access_token, until:Date.now()+Math.max(0,Number(json.expires_in)-60)*1000};
  return tokenCache.value;
}
async function google(env, url) {
  return fetch(url, {headers:{Authorization:"Bearer "+await accessToken(env)}, redirect:"manual"});
}
export function activeStickers(rows) {
  const catalog = new Map();
  for (const [id,name,phrase,fileId,active] of rows) {
    const sticker = String(name ?? "").trim();
    const words = String(phrase ?? "").trim();
    if (String(active).toLowerCase() !== "true" || !ids.test(id ?? "") || !ids.test(fileId ?? "") || !sticker || !words || catalog.has(id)) continue;
    catalog.set(id, {id, sticker, phrase:words, fileId});
  }
  return catalog;
}
async function readCatalog(env) {
  const key = env.GOOGLE_SHEET_ID+":"+env.GOOGLE_CLIENT_EMAIL;
  if (catalogCache?.key === key && catalogCache.until > Date.now()) return catalogCache.data;
  const url = "https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(env.GOOGLE_SHEET_ID)+"/values/"+encodeURIComponent(catalogRange);
  const res = await google(env,url);
  if (!res.ok) throw Error("Google Sheets read failed");
  const data = activeStickers((await res.json()).values ?? []);
  catalogCache = {key,data,until:Date.now()+30_000};
  return data;
}
function json(body, status=200, headers={}) {
  return new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","X-Content-Type-Options":"nosniff",...headers}});
}
export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (request.method !== "GET") return json({error:"Method not allowed"},405,{Allow:"GET"});
    const match = pathname.match(/^\/images\/([A-Za-z0-9_-]{1,128})$/);
    if (pathname !== "/stickers" && !match) return json({error:"Not found"},404);
    try {
      if (!env.GOOGLE_SHEET_ID || !env.GOOGLE_DRIVE_FOLDER_ID || !env.GOOGLE_CLIENT_EMAIL || !env.GOOGLE_PRIVATE_KEY) {
        return json({error:"Sticker service not configured"},503);
      }
      const catalog = await readCatalog(env);
      if (!match) return json([...catalog.values()].map(({id,sticker,phrase})=>({id,sticker,phrase,image:"/images/"+id})),200,
        {"Access-Control-Allow-Origin":"*","Cache-Control":"public, max-age=30"});
      const row = catalog.get(match[1]);
      if (!row) return json({error:"Not found"},404);
      const url = "https://www.googleapis.com/drive/v3/files/"+encodeURIComponent(row.fileId);
      const meta = await google(env,url+"?fields=parents,mimeType,size,trashed");
      if (meta.status === 404 || meta.status === 403) return json({error:"Not found"},404);
      if (!meta.ok) throw Error("Google Drive metadata read failed");
      const file = await meta.json();
      if (file.trashed || !formats.has(file.mimeType) || !(Number(file.size)>0 && Number(file.size)<=limit) ||
          !file.parents?.includes(env.GOOGLE_DRIVE_FOLDER_ID)) return json({error:"Not found"},404);
      const media = await google(env,url+"?alt=media");
      if (!media.ok || media.headers.get("Content-Type")?.split(";")[0] !== file.mimeType) throw Error("Google Drive image read failed");
      return new Response(media.body,{headers:{"Content-Type":file.mimeType,"Cache-Control":"public, max-age=60","X-Content-Type-Options":"nosniff"}});
    } catch (err) {
      console.error(err?.message ?? "Sticker service failed");
      return json({error:"Sticker service temporarily unavailable"},502,{"Access-Control-Allow-Origin":"*","Cache-Control":"no-store"});
    }
  }
};
