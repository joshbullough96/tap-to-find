import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

test("form submission moves one cartoon, appends one literal row, and ignores retries", () => {
  const code=readFileSync(new URL("../../google/Code.gs",import.meta.url),"utf8");
  const rows=[];
  let moves=0, type="image/png";
  const sheet={getLastRow:()=>1+rows.length,appendRow:row=>rows.push([...row]),getRange:()=>({
    createTextFinder:key=>({matchEntireCell:()=>({findNext:()=>rows.find(row=>row[0]===key)})})
  })};
  const context={
    PropertiesService:{getScriptProperties:()=>({getProperty:key=>key})},
    DriveApp:{getFileById:id=>({getId:()=>id,getMimeType:()=>type,getSize:()=>200,
      moveTo:folder=>{assert.equal(folder,"GOOGLE_DRIVE_FOLDER_ID"); moves++;}}),getFolderById:id=>id},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
  };
  runInNewContext(code,context);
  const items=Object.entries({"Sticker name":"Cat","Phrase":"=1+2","Cartoon image":["drive1"]})
    .map(([title,value])=>({getItem:()=>({getTitle:()=>title}),getResponse:()=>value}));
  const event={response:{getId:()=>"response-1",getItemResponses:()=>items}};
  context.handleStickerSubmission(event);
  context.handleStickerSubmission(event);
  assert.deepEqual(rows,[["response-1","Cat","'=1+2","drive1",true]]);
  assert.equal(moves,1);
  type="image/svg+xml";
  assert.throws(()=>context.handleStickerSubmission(event),/Unsupported cartoon image/);
  assert.equal(moves,1);
});
