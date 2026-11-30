import { createHash, randomUUID } from "node:crypto";
import type { Db } from "./db.ts";
import { agreement, agreements, suppliers, state } from "./db.ts";
import { project, weightValue, type EventRow, type Fields, type Intent } from "./domain.ts";
import { extract } from "./ai.ts";
const now = () => new Date().toISOString();
function atomicDraft<T>(db: Db, write: () => T): T {
  db.exec("SAVEPOINT draft_change");
  try {
    const result = write();
    db.exec("RELEASE draft_change");
    return result;
  } catch (error) {
    db.exec("ROLLBACK TO draft_change; RELEASE draft_change");
    throw error;
  }
}
const getDraft = (db: Db, id: string) =>
  db.prepare("SELECT * FROM drafts WHERE id=?").get(id) as any;
const unpack = (d: any) => ({
  ...d,
  fields: JSON.parse(d.fields),
  choices: JSON.parse(d.choices),
});
function matchingSuppliers(db: Db, name?: string) {
  if (!name) return [];
  const needle = name.toLowerCase().trim();
  const all = suppliers(db);
  const exact = all.filter(
    (s) =>
      s.name.toLowerCase() === needle ||
      JSON.parse(s.aliases).some((a: string) => a.toLowerCase() === needle),
  );
  return exact.length
    ? exact
    : all.filter((s) => s.name.toLowerCase().includes(needle));
}
function resolve(db: Db, d: any) {
  const f: Fields = JSON.parse(d.fields);
  let supplierId = d.supplier_id || null,
    agreementId = d.agreement_id || null;
  let question: string | null = null,
    choices: any[] = [];
  if (f.supplier && !supplierId) {
    const matches = matchingSuppliers(db, f.supplier);
    if (matches.length === 1) supplierId = matches[0].id;
    else if (matches.length > 1) {
      question = "Which supplier did you mean?";
      choices = matches.map((s) => ({
        label: `${s.name} · ${s.city}`,
        supplier_id: s.id,
      }));
    } else if (d.intent !== "purchase") {
      agreementId = null;
      question = "Which supplier did you mean?";
      choices = suppliers(db).map(s => ({ label: s.name, supplier_id: s.id }));
    }
  }
  if (
    supplierId &&
    agreementId &&
    agreement(db, agreementId)?.supplier_id !== supplierId
  )
    agreementId = null;
  if (f.alternatives?.length && !question) {
    const key = d.intent === "purchase" ? "quantity_g" : "weight_g";
    question = "Which weight did you mean?";
    choices = f.alternatives.map((n) => ({
      label: `${(n / 1000).toLocaleString("en-IN")} kg`,
      fields: { [key]: n, alternatives: [] },
    }));
  }
  if (d.intent === "purchase") {
    if (!supplierId && !question && !f.supplier)
      question = "Which supplier is this purchase from?";
    if (!f.material && !question) question = "What material did you buy?";
    if (!f.quantity_g && !question)
      question = "How many kilograms did you agree to buy?";
    if (!f.rate_paise_per_kg && !question)
      question = "What is the rate per kilogram?";
  } else {
    if (!agreementId && !question) {
      let list = agreements(db).filter(
        (a) => !supplierId || a.supplier_id === supplierId,
      );
      if (d.intent !== "query")
        list = list.filter((a) => a.status !== "Settled");
      if (list.length === 1) agreementId = list[0].id;
      else if (list.length > 1) {
        question = "Which agreement should this update use?";
        choices = list.map((a) => ({
          label: `${a.supplier} · ${a.material} · ${a.id.slice(0, 8)}`,
          agreement_id: a.id,
        }));
      } else question = "Which agreement should this use?";
    }
    if (d.intent === "delivery" && !f.weight_g && !question)
      question = "What was the net received weight in kilograms?";
    if (d.intent === "delivery" && f.final === undefined && !question) {
      question = "Is more material coming?";
      choices = [
        {
          label: "Final delivery · close delivery stage",
          fields: { final: true },
        },
        { label: "Partial delivery · more coming", fields: { final: false } },
      ];
    }
    if (d.intent === "deduction" && !f.deduction_g && !question)
      question = "How many kilograms of impurity should be deducted?";
    if (d.intent === "payment" && !f.amount_paise && !question)
      question = "How much has already been paid in rupees?";
    if (
      d.intent === "correction" &&
      (!f.field || f.value === undefined) &&
      !question
    )
      question = "Which saved value should change, and to what number?";
  }
  db.prepare(
    "UPDATE drafts SET supplier_id=?,agreement_id=?,question=?,choices=?,updated_at=? WHERE id=?",
  ).run(
    supplierId,
    agreementId,
    question,
    JSON.stringify(choices),
    now(),
    d.id,
  );
  return draftView(db, d.id);
}
export function draftView(db: Db, id: string) {
  const raw = getDraft(db, id);
  if (!raw) return null;
  const d = unpack(raw);
  const a = d.agreement_id ? agreement(db, d.agreement_id) : null;
  let preview: any = null,
    correction: any = null;
  const f = d.fields as Fields;
  if (d.intent === "purchase" && f.quantity_g && f.rate_paise_per_kg)
    preview = {
      expected_paise: weightValue(f.quantity_g, f.rate_paise_per_kg),
    };
  if (a) {
    const synthetic: EventRow = {
      id: "preview",
      agreement_id: a.id,
      kind: d.intent,
      data: JSON.stringify(f),
      source_transcript: d.transcript,
      created_at: now(),
    };
    const base = db
      .prepare(
        "SELECT * FROM events WHERE agreement_id=? ORDER BY created_at,rowid",
      )
      .all(a.id) as EventRow[];
    if (["delivery", "deduction", "payment"].includes(d.intent))
      preview = project(a, [...base, synthetic]);
    else if (d.intent === "correction" && f.field && f.value !== undefined) {
      const target =
        f.target_event_id ||
        ({
          weight_g: "delivery",
          deduction_g: "deduction",
          amount_paise: "payment",
        }[f.field] &&
          [...base]
            .reverse()
            .find(
              (e) =>
                e.kind ===
                (
                  {
                    weight_g: "delivery",
                    deduction_g: "deduction",
                    amount_paise: "payment",
                  } as Record<string, string>
                )[f.field!],
            )?.id) ||
        "agreement";
      let oldValue =
        target === "agreement"
          ? (a as any)[f.field]
          : JSON.parse(base.find((e) => e.id === target)?.data || "{}")[
              f.field
            ];
      for (const e of base)
        if (e.kind === "correction") {
          const prior = JSON.parse(e.data);
          if (prior.target_event_id === target && prior.field === f.field)
            oldValue = prior.value;
        }
      correction = {
        target_event_id: target,
        field: f.field,
        old_value: oldValue,
        new_value: f.value,
      };
      synthetic.data = JSON.stringify({
        target_event_id: target,
        field: f.field,
        value: f.value,
      });
      preview = project(a, [...base, synthetic]);
    } else preview = a;
  }
  const reviewKey = createHash("sha256").update(JSON.stringify([
    d.id, d.fields, d.supplier_id, d.agreement_id, d.transcript, d.question, a?.events.map(e => e.id)
  ])).digest("hex");
  return { ...d, agreement: a, preview, correction, reviewKey };
}
export async function interpret(
  db: Db,
  transcript: string,
  mode: string,
  contextId?: string,
  targetEventId?: string,
) {
  if (!transcript.trim()) throw new Error("Enter or speak an update first.");
  const result = await extract(transcript, mode, db);
  if (result.intent === "unknown")
    throw new Error(
      "I could not tell what you want to record. Try a purchase, delivery, deduction, payment or balance question.",
    );
  const f = result.fields;
  if (result.intent === "correction" && targetEventId)
    f.target_event_id = targetEventId;
  if (result.intent === "query") {
    let matches = f.supplier ? matchingSuppliers(db, f.supplier) : [];
    if (!f.supplier && contextId) {
      const a = agreement(db, contextId);
      if (a) matches = suppliers(db).filter((s) => s.id === a.supplier_id);
    }
    if (matches.length > 1)
      return {
        kind: "query-clarify",
        question: "Which supplier balance?",
        choices: matches.map((s) => ({ label: s.name, supplier_id: s.id })),
      };
    if (!matches.length)
      return {
        kind: "query-clarify",
        question: "Which supplier balance?",
        choices: suppliers(db).map((s) => ({
          label: s.name,
          supplier_id: s.id,
        })),
      };
    return query(db, matches[0].id);
  }
  const id = randomUUID(),
    t = now();
  const d = {
    id,
    intent: result.intent,
    supplier_id: null,
    agreement_id:
      result.intent === "purchase"
        ? null
        : contextId && agreement(db, contextId)
          ? contextId
          : null,
    fields: JSON.stringify(f),
    transcript,
    question: null,
    choices: "[]",
    status: "open",
    created_at: t,
    updated_at: t,
    save_key: randomUUID(),
  };
  return atomicDraft(db, () => {
    db.prepare(
      "INSERT INTO drafts(id,intent,supplier_id,agreement_id,fields,transcript,question,choices,status,created_at,updated_at,save_key) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
  ).run(
    d.id,
    d.intent,
    d.supplier_id,
    d.agreement_id,
    d.fields,
    d.transcript,
    d.question,
    d.choices,
    d.status,
    d.created_at,
    d.updated_at,
    d.save_key,
  );
    return { kind: "draft", draft: resolve(db, d) };
  });
}
export function updateDraft(db: Db, id: string, patch: any) {
  const d = getDraft(db, id);
  if (!d || d.status !== "open")
    throw new Error("This draft is no longer open.");
  const fields = { ...JSON.parse(d.fields), ...(patch.fields || {}) };
  if (fields.final !== undefined && typeof fields.final !== "boolean")
    throw new Error("Choose final or partial delivery.");
  for (const key of ["supplier","material"]) {
    if (fields[key] !== undefined && (typeof fields[key] !== "string" || fields[key].length > 160))
      throw new Error("Enter a short supplier or material name.");
  }
  for (const k of [
    "quantity_g",
    "rate_paise_per_kg",
    "weight_g",
    "deduction_g",
    "amount_paise",
    "value",
  ])
    if (
      fields[k] !== undefined &&
      (!Number.isSafeInteger(fields[k]) || fields[k] < 0)
    )
      throw new Error("Enter a valid positive number.");
  let supplierId = patch.supplier_id || d.supplier_id,
    agreementId = patch.agreement_id || d.agreement_id;
  if (patch.fields?.supplier) supplierId = null;
  if (patch.agreement_id) {
    const a = agreement(db, patch.agreement_id);
    if (!a) throw new Error("Agreement not found.");
    supplierId = a.supplier_id;
  }
  return atomicDraft(db, () => {
    db.prepare(
      "UPDATE drafts SET fields=?,supplier_id=?,agreement_id=?,updated_at=? WHERE id=?",
    ).run(JSON.stringify(fields), supplierId, agreementId, now(), id);
    return resolve(db, getDraft(db, id));
  });
}
export function cancelDraft(db: Db, id: string) {
  db.prepare(
    "UPDATE drafts SET status='cancelled',updated_at=? WHERE id=? AND status='open'",
  ).run(now(), id);
  return { ok: true };
}
// A second utterance edits the open proposal. The ledger still requires Save.
export async function revise(db: Db, id: string, reply: string, mode: string) {
  const draft = draftView(db,id);
  if (!draft || draft.status !== "open") throw new Error("This draft is no longer open.");
  const text = reply.trim();
  if (!text) throw new Error("Enter the missing detail.");
  const choice = draft.choices.find((item:any) =>
    item.label.toLowerCase() === text.toLowerCase() ||
    item.label.split(" · ")[0].toLowerCase() === text.toLowerCase()
  );
  let patch:any = choice;
  if (!patch) {
    const bareNumber = /^\d+(?:\.\d+)?$/.test(text);
    const unit = bareNumber && draft.question?.includes("kilograms") ? " kg" :
      bareNumber && (draft.question?.includes("rupees") || draft.question === "What is the rate per kilogram?") ? " rupees" : "";
    const {fields} = await extract(draft.intent + " " + text + unit,mode,db);
    const changes:Record<string,unknown> = {};
    const keys:Record<string,string[]> = {
      purchase:["supplier","material","quantity_g","rate_paise_per_kg"],
      delivery:["weight_g","final"], deduction:["deduction_g"], payment:["amount_paise"],
      correction:["field","value"]
    };
    for(const key of keys[draft.intent] || []) {
      const value=fields[key as keyof Fields];
      if(value!==undefined) changes[key]=value;
    }
    if (draft.question === "Which supplier is this purchase from?" && !fields.supplier) changes.supplier=text;
    if (draft.question === "What material did you buy?" && !fields.material) changes.material=text;
    const replaceSupplier = text.match(/^(?:change (?:the )?supplier to|supplier is|supplier should be)\s+(.+?)\s*[.!?]?$/i);
    if (draft.intent === "purchase" && replaceSupplier) changes.supplier = replaceSupplier[1];
    if (draft.question === "Is more material coming?") {
      if (/^(no|नहीं|ਨਹੀਂ|final)$/i.test(text)) changes.final=true;
      if (/^(yes|हाँ|ਹਾਂ|partial)$/i.test(text)) changes.final=false;
    }
    if(changes.quantity_g || changes.weight_g) changes.alternatives=[];
    if(!Object.keys(changes).length) throw new Error("Choose an option or use Correct values to edit the draft.");
    patch={fields:changes};
  }
  updateDraft(db,id,patch);
  db.prepare("UPDATE drafts SET transcript=transcript || char(10) || ? WHERE id=?").run(text,id);
  return draftView(db,id);
}
export function query(db: Db, supplierId: string) {
  const supplier = suppliers(db).find((s) => s.id === supplierId);
  if (!supplier) throw new Error("Supplier not found.");
  const list = agreements(db).filter((a) => a.supplier_id === supplierId);
  return {
    kind: "answer",
    supplier,
    agreements: list,
    balance_paise: list.reduce((n, a) => n + a.balance_paise, 0),
    payable_paise: list.reduce((n, a) => n + a.payable_paise, 0),
    paid_paise: list.reduce((n, a) => n + a.paid_paise, 0),
  };
}
export function saveDraft(db: Db, id: string, reviewed?: string) {
  db.exec("BEGIN IMMEDIATE");
  let result;
  try {
    result = commitReviewedDraft(db, id, reviewed);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return { ...result, state: state(db) };
}
function commitReviewedDraft(db: Db, id: string, reviewed?: string) {
  const d = getDraft(db, id);
  if (!d) throw new Error("Draft not found.");
  if (d.status === "saved")
    return {
      saved: true,
      id: d.saved_record_id,
      duplicate: true,
      agreement_id: d.intent === "purchase" ? d.saved_record_id : d.agreement_id,
    };
  if (d.status !== "open") throw new Error("This draft was cancelled.");
  const view = resolve(db, d);
  if (reviewed !== undefined && reviewed !== view.reviewKey)
    throw Object.assign(new Error("This draft or its agreement changed. Check the refreshed figures and confirm again."), { code: "STALE_REVIEW" });
  if (view.question)
    throw new Error("Answer the review question before saving.");
  const f = view.fields as Fields;
  const positive = (n: any, label: string) => {
    if (!Number.isSafeInteger(n) || n <= 0)
      throw new Error(`Enter a valid ${label}.`);
  };
  if (d.intent === "purchase") {
    positive(f.quantity_g, "quantity");
    positive(f.rate_paise_per_kg, "rate");
    if (!view.supplier_id && !f.supplier?.trim())
      throw new Error("Choose a supplier.");
  }
  if (d.intent === "delivery") positive(f.weight_g, "net weight");
  if (d.intent === "deduction") positive(f.deduction_g, "deduction");
  if (d.intent === "payment") positive(f.amount_paise, "payment");
  if (d.intent==="correction") {
    if (!["agreed_g","weight_g","rate_paise_per_kg","amount_paise","deduction_g"].includes(f.field||""))
      throw new Error("Choose a saved weight, rate or payment to correct.");
    positive(f.value,"replacement value");
    if(view.preview?.deduction_g>view.preview?.delivered_g)
      throw new Error("The corrected receipt cannot be smaller than the impurity deduction.");
  }
  const a = view.agreement;
  if (d.intent !== "purchase" && !a) throw new Error("Choose an agreement.");
  if (d.intent === "delivery" && a.final)
    throw new Error(
      "This agreement already has a final delivery. Correct the saved receipt if needed.",
    );
  if (
    d.intent === "deduction" &&
    f.deduction_g! > a.delivered_g - a.deduction_g
  )
    throw new Error("Deduction cannot exceed received weight.");
  let recordId = "";
    if (d.intent === "purchase") {
      recordId = randomUUID();
      let supplierId = view.supplier_id;
      if (!supplierId) {
        supplierId = randomUUID();
        db.prepare(
          "INSERT INTO suppliers(id,name,aliases,city) VALUES(?,?,?,?)",
        ).run(supplierId, f.supplier!.trim(), "[]", "");
      }
      db.prepare(
        "INSERT INTO agreements(id,supplier_id,material,agreed_g,rate_paise_per_kg,source_transcript,created_at) VALUES(?,?,?,?,?,?,?)",
      ).run(
        recordId,
        supplierId,
        f.material!,
        f.quantity_g!,
        f.rate_paise_per_kg!,
        d.transcript,
        now(),
      );
    } else {
      recordId = randomUUID();
      let data: any = f;
      if (d.intent === "correction") {
        let target = f.target_event_id;
        if (!target) {
          const targetKind = {
            weight_g: "delivery",
            deduction_g: "deduction",
            amount_paise: "payment",
          }[f.field || ""];
          if (targetKind) {
            const prior = db
              .prepare(
                "SELECT id FROM events WHERE agreement_id=? AND kind=? ORDER BY created_at DESC,rowid DESC LIMIT 1",
              )
              .get(a.id, targetKind) as any;
            target = prior?.id;
          } else target = "agreement";
        }
        if (!target) throw new Error("No saved value matches this correction.");
        const old =
          view.correction?.old_value ??
          (target === "agreement"
            ? (a as any)[f.field!]
            : JSON.parse(
                (
                  db
                    .prepare(
                      "SELECT data FROM events WHERE id=? AND agreement_id=?",
                    )
                    .get(target, a.id) as any
                )?.data || "null",
              )?.[f.field!]);
        if (old === undefined)
          throw new Error("The correction target was not found.");
        data = {
          target_event_id: target,
          field: f.field,
          old_value: old,
          value: f.value,
        };
      }
      db.prepare(
        "INSERT INTO events(id,agreement_id,kind,data,source_transcript,created_at,idempotency_key) VALUES(?,?,?,?,?,?,?)",
      ).run(
        recordId,
        a.id,
        d.intent,
        JSON.stringify(data),
        d.transcript,
        now(),
        d.save_key,
      );
    }
    db.prepare(
      "UPDATE drafts SET status='saved',saved_record_id=?,updated_at=? WHERE id=?",
    ).run(recordId, now(), id);
  return {
    saved: true,
    id: recordId,
    agreement_id: d.intent === "purchase" ? recordId : a.id,
    duplicate: false,
  };
}
