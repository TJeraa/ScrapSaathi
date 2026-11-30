import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { project, type AgreementRow, type EventRow } from "./domain.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export function loadEnv() {
  const path = resolve(root, ".env");
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]])
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
}
export const privateLedgerId = 0x53415944;
export function openDb(path?: string, privateYard = false) {
  loadEnv();
  const file =
    path ||
    resolve(root, process.env.DATABASE_PATH || "data/scrapsaathi.sqlite");
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA busy_timeout=5000");
  const marker = db.prepare("PRAGMA application_id").get()?.application_id;
  if (privateYard && marker !== privateLedgerId) {
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' LIMIT 1").get()) {
      db.close();
      throw new Error("Choose a new database file for the private yard.");
    }
    db.exec("PRAGMA application_id=" + privateLedgerId);
  } else if (!privateYard && marker === privateLedgerId) {
    db.close();
    throw new Error("This ledger must be opened in private mode.");
  }
  db.exec(
    readFileSync(resolve(root, "server/migrations/001_initial.sql"), "utf8"),
  );
  return db;
}
export type Db = DatabaseSync;
const now = () => new Date().toISOString();
export function seed(db: Db) {
  const count = (
    db.prepare("SELECT COUNT(*) AS n FROM suppliers").get() as { n: number }
  ).n;
  if (count) return;
  const add = db.prepare(
    "INSERT INTO suppliers(id,name,aliases,city) VALUES(?,?,?,?)",
  );
  for (const [id, name, aliases, city] of [
    [
      "sharma",
      "Sharma Traders",
      '["Sharma ji","शर्मा जी","ਸ਼ਰਮਾ ਜੀ"]',
      "Ludhiana",
    ],
    ["sharma-steel", "Sharma Steel", "[]", "Gobindgarh"],
    ["kumar", "Kumar Metals", "[]", "Ludhiana"],
    ["gill", "Gill Scrap Co.", "[]", "Mandi Gobindgarh"],
    ["singh-one", "Singh Metals", "[]", "Ludhiana"],
    ["singh-two", "Singh Scrap", "[]", "Amritsar"],
  ])
    add.run(id, name, aliases, city);
  db.prepare(
    "INSERT INTO agreements(id,supplier_id,material,agreed_g,rate_paise_per_kg,source_transcript,created_at) VALUES(?,?,?,?,?,?,?)",
  ).run(
    "sample-kumar",
    "kumar",
    "Iron scrap",
    5000000,
    4200,
    "Sample: 5 tonnes iron scrap at ₹42/kg",
    now(),
  );
  db.prepare(
    "INSERT INTO agreements(id,supplier_id,material,agreed_g,rate_paise_per_kg,source_transcript,created_at) VALUES(?,?,?,?,?,?,?)",
  ).run(
    "sample-gill",
    "gill",
    "Iron scrap",
    3000000,
    3900,
    "Sample: 3 tonnes iron scrap at ₹39/kg",
    now(),
  );
  db.prepare(
    "INSERT INTO events(id,agreement_id,kind,data,source_transcript,created_at,idempotency_key) VALUES(?,?,?,?,?,?,?)",
  ).run(
    "sample-gill-delivery",
    "sample-gill",
    "delivery",
    JSON.stringify({ weight_g: 2850000, final: true }),
    "Sample: 2,850 kg final receipt",
    now(),
    "sample-gill-delivery",
  );
}
export function suppliers(db: Db) {
  return db.prepare("SELECT * FROM suppliers ORDER BY name").all() as any[];
}
export function agreements(db: Db) {
  const rows = db
    .prepare(
      "SELECT a.*,s.name AS supplier FROM agreements a JOIN suppliers s ON s.id=a.supplier_id ORDER BY a.created_at DESC, a.rowid DESC",
    )
    .all() as AgreementRow[];
  return rows.map((a) =>
    project(
      a,
      db
        .prepare(
          "SELECT * FROM events WHERE agreement_id=? ORDER BY created_at,rowid",
        )
        .all(a.id) as EventRow[],
    ),
  );
}
export function agreement(db: Db, id: string) {
  return agreements(db).find((a) => a.id === id);
}
export function state(db: Db) {
  return {
    suppliers: suppliers(db),
    agreements: agreements(db),
    openDrafts: db
      .prepare(
        "SELECT * FROM drafts WHERE status='open' ORDER BY updated_at DESC",
      )
      .all()
      .map((d: any) => ({
        ...d,
        fields: JSON.parse(d.fields),
        choices: JSON.parse(d.choices),
      })),
    providers: {
      localSpeech: !!process.env.YARD_SPEECH_URL,
      speech: !!process.env.SARVAM_API_KEY,
      model: !!process.env.ANTHROPIC_API_KEY,
    },
  };
}
