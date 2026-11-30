import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDb, seed, agreements } from "../server/db.ts";
import {
  interpret,
  updateDraft,
  saveDraft,
  cancelDraft,
  query,
  revise,
} from "../server/core.ts";

test("supplier clarification and two partial receipts keep one agreement open",async()=>{
  const db=openDb(":memory:");seed(db);
  try {
    const proposed:any=await interpret(db,"Singh se 10 tonne loha khareeda hai 40 rupaye kilo","sample");
    const chosen=await revise(db,proposed.draft.id,"Singh Metals","sample");
    assert.equal(chosen.fields.quantity_g,10000000);
    const id=saveDraft(db,chosen.id).agreement_id;
    for(const amount of [2000,3000]){
      const receipt:any=await interpret(db,"Delivery received","sample",id);
      const weighed=await revise(db,receipt.draft.id,amount+" kg","sample");
      assert.equal(weighed.id,receipt.draft.id);
      await revise(db,weighed.id,"Partial","sample");
      saveDraft(db,weighed.id);
      assert.equal(saveDraft(db,weighed.id).duplicate,true);
    }
    const deal=agreements(db).find(a=>a.id===id)!;
    assert.equal(deal.status,"Partially delivered");
    assert.equal(deal.delivered_g,5000000);
  } finally {db.close();}
});

test("purchase through balance survives SQLite reopen and duplicate payment save", async () => {
  const dir = mkdtempSync(join(tmpdir(), "scrapsaathi-")),
    path = join(dir, "test.sqlite");
  try {
    let db = openDb(path);
    seed(db);
    const purchase: any = await interpret(
      db,
      "Sharma ji se 10 tonne loha khareeda hai, 40 rupaye kilo ke hisaab se.",
      "sample",
    );
    assert.equal(purchase.draft.fields.quantity_g, 10000000);
    assert.equal(purchase.draft.preview.expected_paise, 40000000);
    const corrected = updateDraft(db, purchase.draft.id, {
      fields: { quantity_g: 10000000 },
    });
    assert.equal(corrected.question, null);
    const savedPurchase = saveDraft(db, purchase.draft.id);
    const id = savedPurchase.agreement_id;
    const delivery: any = await interpret(
      db,
      "Sharma ji ki gaadi aa gayi, net weight 9,800 kilo hai.",
      "sample",
      id,
    );
    assert.equal(delivery.draft.question, "Is more material coming?");
    assert.equal(delivery.draft.preview.shortfall_g, 200000);
    updateDraft(db, delivery.draft.id, { fields: { final: true } });
    saveDraft(db, delivery.draft.id);
    const deduction: any = await interpret(
      db,
      "Isme 100 kilo impurity ki katauti laga do.",
      "sample",
      id,
    );
    assert.equal(deduction.draft.preview.payable_paise, 38800000);
    saveDraft(db, deduction.draft.id);
    const payment: any = await interpret(
      db,
      "Sharma ji ko 2 lakh de diye.",
      "sample",
      id,
    );
    assert.equal(payment.draft.preview.balance_paise, 18800000);
    saveDraft(db, payment.draft.id);
    const again = saveDraft(db, payment.draft.id);
    assert.equal(again.duplicate, true);
    const before = (
      db
        .prepare("SELECT COUNT(*) AS n FROM events WHERE agreement_id=?")
        .get(id) as any
    ).n;
    const answer: any = await interpret(
      db,
      "Sharma ji ka kitna paisa baaki hai?",
      "sample",
      id,
    );
    assert.equal(answer.balance_paise, 18800000);
    assert.equal(
      (
        db
          .prepare("SELECT COUNT(*) AS n FROM events WHERE agreement_id=?")
          .get(id) as any
      ).n,
      before,
    );
    db.close();
    db = openDb(path);
    assert.equal(
      agreements(db).find((a) => a.id === id)?.balance_paise,
      18800000,
    );
    assert.equal(query(db, "sharma").balance_paise, 18800000);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("cancel, partial receipts, supplier ambiguity and correction append", async () => {
  const db = openDb(":memory:");
  seed(db);
  const ambiguous: any = await interpret(
    db,
    "Singh se 10 tonne loha khareeda hai 40 rupaye kilo",
    "sample",
  );
  assert.equal(ambiguous.draft.question, "Which supplier did you mean?");
  assert.equal(ambiguous.draft.choices.length, 2);
  cancelDraft(db, ambiguous.draft.id);
  assert.throws(() => saveDraft(db, ambiguous.draft.id), /cancelled/);
  const p: any = await interpret(
    db,
    "Sharma ji se 10 tonne loha khareeda hai, 40 rupaye kilo ke hisaab se.",
    "sample",
  );
  const id = saveDraft(db, p.draft.id).agreement_id;
  const first: any = await interpret(
    db,
    "Sharma ji ki gaadi aa gayi, net weight 4,000 kilo hai.",
    "sample",
    id,
  );
  updateDraft(db, first.draft.id, { fields: { final: false } });
  saveDraft(db, first.draft.id);
  assert.equal(
    agreements(db).find((a) => a.id === id)?.status,
    "Partially delivered",
  );
  const second: any = await interpret(
    db,
    "Sharma ji ki gaadi aa gayi, net weight 5,800 kilo hai.",
    "sample",
    id,
  );
  updateDraft(db, second.draft.id, { fields: { final: true } });
  saveDraft(db, second.draft.id);
  assert.equal(agreements(db).find((a) => a.id === id)?.delivered_g, 9800000);
  const correction: any = await interpret(
    db,
    "Correct delivery to 5,700 kg",
    "sample",
    id,
  );
  assert.equal(correction.draft.intent, "correction");
  saveDraft(db, correction.draft.id);
  const a = agreements(db).find((a) => a.id === id)!;
  assert.equal(a.delivered_g, 9700000);
  assert.equal(a.events.filter((e) => e.kind === "correction").length, 1);
  db.close();
});
test("uncertain number retains understood fields until one choice is made", async () => {
  const db = openDb(":memory:");
  seed(db);
  const r: any = await interpret(
    db,
    "Sharma ji se 15 or 50 tonne loha khareeda hai 40 rupaye kilo",
    "sample",
  );
  assert.equal(r.draft.question, "Which weight did you mean?");
  assert.equal(r.draft.fields.material, "Iron scrap");
  assert.equal(r.draft.fields.rate_paise_per_kg, 4000);
  assert.equal(r.draft.choices.length, 2);
  const chosen = updateDraft(db, r.draft.id, r.draft.choices[0]);
  assert.equal(chosen.question, null);
  assert.equal(chosen.fields.quantity_g, 15000000);
  db.close();
});
