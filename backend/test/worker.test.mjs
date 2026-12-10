import assert from "node:assert/strict";
import { test } from "node:test";
import { webcrypto } from "node:crypto";
import worker from "../src/worker.mjs";

test("public sticker flow does not expose Drive IDs or read arbitrary files", async t => {
  t.mock.method(globalThis, "fetch", async (target, options) => {
    const url = new URL(target);
    if (url.hostname === "oauth2.googleapis.com") {
      assert.ok(options.body.get("assertion").split(".").length === 3);
      return Response.json({access_token:"mock",expires_in:3600});
    }
    assert.equal(options.headers.Authorization,"Bearer mock");
    if (url.hostname === "sheets.googleapis.com") {
      return Response.json({values:[
        ["one","Cat","You found the cat","drive1","TRUE"],
        ["hidden","Dog","You found the dog","drive2","FALSE"],
        ["wrongfolder","Star","You found the star","drive3","TRUE"]
      ]});
    }
    const id = url.pathname.split("/").at(-1);
    assert.notEqual(id,"drive2","must not request hidden files");
    if (url.searchParams.has("fields")) return Response.json({
      mimeType:"image/png",size:"4",parents:[id==="drive3" ? "other" : "folder"]
    });
    assert.equal(id,"drive1");
    return new Response("test",{headers:{"Content-Type":"image/png"}});
  });
  if (!globalThis.crypto) Object.defineProperty(globalThis,"crypto",{value:webcrypto,configurable:true});
  const key = await crypto.subtle.generateKey({name:"RSASSA-PKCS1-v1_5",modulusLength:2048,
    publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["sign","verify"]);
  const pem=Buffer.from(await crypto.subtle.exportKey("pkcs8",key.privateKey)).toString("base64");
  const env={GOOGLE_CLIENT_EMAIL:"mock@example.test",GOOGLE_PRIVATE_KEY:"-----BEGIN PRIVATE KEY-----\n"+pem+"\n-----END PRIVATE KEY-----",
    GOOGLE_SHEET_ID:"sheet",GOOGLE_DRIVE_FOLDER_ID:"folder"};
  const get = (path,options) => worker.fetch(new Request("https://game.example.test"+path,options),env);
  assert.equal((await get("/stickers",{method:"POST"})).status,405);
  const list = await get("/stickers");
  assert.equal(list.headers.get("Access-Control-Allow-Origin"),"*");
  assert.deepEqual(await list.json(),[
    {id:"one",sticker:"Cat",phrase:"You found the cat",image:"/images/one"},
    {id:"wrongfolder",sticker:"Star",phrase:"You found the star",image:"/images/wrongfolder"}
  ]);
  assert.equal(await (await get("/images/one")).text(),"test");
  for (const path of ["/images/hidden","/images/wrongfolder","/images/drive1","/other"]) {
    assert.equal((await get(path)).status,404);
  }
});
