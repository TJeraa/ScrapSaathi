import { rmSync, existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { openDb, seed, loadEnv, privateLedgerId } from "./db.ts";
loadEnv();
const path = resolve(process.env.DATABASE_PATH || "data/scrapsaathi.sqlite");
if (process.env.NODE_ENV === "production") throw new Error("Reset is available only for the sample ledger.");
if (existsSync(path)) {
  const check = new DatabaseSync(path,{readOnly:true});
  const marker = check.prepare("PRAGMA application_id").get()?.application_id;
  check.close();
  if (marker === privateLedgerId) throw new Error("Reset is available only for the sample ledger.");
}
rmSync(path, { force: true });
rmSync(path + "-wal", { force: true });
rmSync(path + "-shm", { force: true });
const db = openDb(path);
seed(db);
db.close();
console.log("Database reset to sample suppliers and worklist.");
