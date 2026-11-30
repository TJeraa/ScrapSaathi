import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("only the signed-in owner can read the private yard and confirm a first purchase",async () => {
  const dir=await mkdtemp(join(tmpdir(),"owner-entry-"));
  const password=randomUUID();
  const server=spawn(process.execPath,["server/server.ts","--private"],{
    env:{...process.env,YARD_PORT:"0",YARD_OWNER_PASSWORD:password,YARD_DATABASE_PATH:join(dir,"yard.sqlite")},
    windowsHide:true,stdio:["ignore","pipe","pipe"]
  });
  try {
    const [line]=await once(server.stdout,"data");
    const url=String(line).trim().split(" ").at(-1);
    const headers={Authorization:"Basic "+Buffer.from("owner:"+password).toString("base64"),"Content-Type":"application/json"};
    assert.equal((await fetch(url+"/api/state")).status,401);
    const state=await (await fetch(url+"/api/state",{headers})).json();
    assert.equal(state.privateYard,true);
    assert.deepEqual(state.agreements,[]);
    const body=JSON.stringify({mode:"device",transcript:"Bought ten tons of iron from Harbor Metals at forty rupees per kg"});
    assert.equal((await fetch(url+"/api/interpret",{method:"POST",headers:{...headers,Origin:"https://elsewhere.invalid"},body})).status,403);
    const proposed=await (await fetch(url+"/api/interpret",{method:"POST",headers,body})).json();
    const saveUrl=url+"/api/drafts/"+proposed.draft.id+"/save";
    assert.equal((await fetch(saveUrl,{method:"POST",headers,body:"{}"})).status,409);
    const saved=await (await fetch(saveUrl,{method:"POST",headers,body:JSON.stringify({reviewKey:proposed.draft.reviewKey})})).json();
    assert.equal(saved.state.agreements[0].supplier,"Harbor Metals");
    assert.equal(saved.state.agreements[0].expected_paise,40000000);
  } finally {
    if(server.exitCode === null) {
      const stopped=once(server,"exit");
      server.kill();
      await stopped;
    }
    await rm(dir,{recursive:true,force:true});
  }
});
