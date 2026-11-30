import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { openDb, seed, state } from "../server/db.ts";
import { draftView, interpret, saveDraft, updateDraft } from "../server/core.ts";
import { sampleExtract } from "../server/domain.ts";

async function propose(...args: Parameters<typeof interpret>) {
  const result = await interpret(...args);
  assert.ok("draft" in result, "Expected an unsaved draft");
  return result;
}

test("device speech preserves quantities and asks about an unfamiliar supplier", async () => {
  const db = openDb(":memory:");
  try {
    seed(db);
    const extracted = sampleExtract("Paid two hundred thousand rupees");
    assert.deepEqual(extracted, {intent:"payment",fields:{amount_paise:20000000}});
    assert.equal(sampleExtract("गाड़ी आ गई, नौ हजार आठ सौ किलो").fields.weight_g, 9800000);
    assert.equal(sampleExtract("Paid two lakh fifty thousand rupees").fields.amount_paise,25000000);
    const r = await propose(db,"Paid Harbor Metals 200 rupees","device","sample-gill");
    assert.equal(r.draft.question, "Which supplier did you mean?");
    assert.equal(r.draft.agreement_id,null);
    assert.throws(() => sampleExtract("Paid minus five rupees"),/positive/);
  } finally { db.close(); }
});

test("a changed payment preview requires another review and a retry returns its agreement", async () => {
  const db = openDb(":memory:");
  try {
    seed(db);
    const first = await propose(db,"Paid 100 rupees","device","sample-gill");
    const second = await propose(db,"Paid 200 rupees","device","sample-gill");
    saveDraft(db,second.draft.id,second.draft.reviewKey);
    assert.throws(()=>saveDraft(db,first.draft.id,first.draft.reviewKey), /confirm again/);
    const refreshed = draftView(db,first.draft.id);
    const result = saveDraft(db,first.draft.id,refreshed.reviewKey);
    const retry = saveDraft(db,first.draft.id,refreshed.reviewKey);
    assert.equal(retry.agreement_id,result.agreement_id);
    assert.equal(retry.duplicate,true);
  } finally { db.close(); }
});

test("an invalid correction to an unsaved purchase leaves the previous review intact", async () => {
  const db = openDb(":memory:");
  try {
    const r = await propose(db,"Bought ten tons of iron from Harbor Metals at forty rupees per kg","device");
    assert.throws(()=>updateDraft(db,r.draft.id,{fields:{quantity_g:Number.MAX_SAFE_INTEGER,rate_paise_per_kg:100000}}),/limit/);
    assert.equal(draftView(db,r.draft.id).reviewKey,r.draft.reviewKey);
  } finally { db.close(); }
});

test("a private yard starts empty and its backup reopens independently", async () => {
  const dir = mkdtempSync(join(tmpdir(),"private-yard-"));
  const file = join(dir,"private.sqlite"), snapshots = join(dir,"snapshots");
  try {
    const db = openDb(file,true);
    try {
      assert.equal(state(db).agreements.length,0);
      const r = await propose(db,"Bought ten tons of iron from Harbor Metals at forty rupees per kg","device");
      saveDraft(db,r.draft.id,r.draft.reviewKey);
      execFileSync(process.execPath,["server/backup.ts"],{env:{...process.env,YARD_DATABASE_PATH:file,YARD_BACKUP_DIR:snapshots},windowsHide:true});
    } finally { db.close(); }
    assert.throws(()=>openDb(file,false),/private mode/);
    const copy = openDb(join(snapshots,readdirSync(snapshots)[0],"yard.sqlite"),true);
    try { assert.equal(state(copy).agreements[0].expected_paise,40000000); }
    finally { copy.close(); }
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
