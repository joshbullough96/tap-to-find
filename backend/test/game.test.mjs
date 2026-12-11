import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const js = readFileSync(new URL("../../script.js",import.meta.url),"utf8")
  .replace(/^[\s\S]*?(?=let stickerData)/, "const celebrationAnimation = Promise.resolve();\n")
  .replace(/\ninit\(\);/,"\nready = init();");
for (const enabled of [false,true]) {
  test((enabled?"Dedicated":"Legacy")+" catalog populates the dropdown and picks the correct duplicate display name", async () => {
    const elements = new Map();
    const node = () => ({
      options:[{}], children:[], style:{}, disabled:true, paused:true, readyState:1,
      setAttribute(){}, focus(){}, pause(){},
      get firstElementChild(){return this.children[0] || {focus(){}}},
      appendChild(x){this.options.push(x);this.children.push(x)},
      replaceChildren(){this.children=[]},
      classList:{add(){}}, addEventListener(type, listener){this[type]=listener}
    });
    const document = {getElementById(id){ if(!elements.has(id)) elements.set(id,node());return elements.get(id); },
      querySelector(){return {content:enabled?"https://stickers.example.test":""}}, createElement:node};
    const context = {document,ready:null,URL,window:{innerWidth:900,innerHeight:700},console,
      ResizeObserver:class { observe(){} }, HTMLMediaElement:{HAVE_NOTHING:0},
      Swal:{fire(){ throw Error("Unexpected load error"); }},
      fetch:async url=>{
        assert.equal(new URL(url).hostname,enabled?"stickers.example.test":"getsheet.josh-bullough12.workers.dev");
        return {ok:true,json:async()=>enabled?[
          {id:"first",sticker:"Cat",phrase:"One",image:"/images/first"},
          {id:"second",sticker:"Cat",phrase:"Two",image:"/images/second"},
          {id:"invalid",sticker:"Cat",phrase:"Three",image:"https://other.example.test/image"},
        ]:{values:[["name","image","phrase"],["Cat","https://old.test/one.png","One"],["Cat","https://old.test/two.png","Two"]]}};
      }};
    runInNewContext(js,context);
    const start = elements.get("startGame");
    assert.equal(start.disabled,true);
    await context.ready;
    assert.equal(start.disabled,false);
    const selector = elements.get("sticker");
    assert.equal(selector.options.length,3);
    selector.value = selector.options[2].value;
    start.click();
    assert.equal(elements.get("popupWord").textContent,"Two");
    assert.equal(elements.get("popupImage").src,enabled?"https://stickers.example.test/images/second":"https://old.test/two.png");
  });
}
