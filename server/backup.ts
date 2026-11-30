import { DatabaseSync } from "node:sqlite";
import { mkdirSync, mkdtempSync, chmodSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadEnv, privateLedgerId } from "./db.ts";

loadEnv();
const source = resolve(process.env.YARD_DATABASE_PATH || "data/private-yard.sqlite");
const db = new DatabaseSync(source, {readOnly:true});
try {
  if (db.prepare("PRAGMA application_id").get()?.application_id !== privateLedgerId)
    throw new Error("Select the private yard database to back up.");
  const root = resolve(process.env.YARD_BACKUP_DIR || "data/backups");
  mkdirSync(root,{recursive:true,mode:0o700});
  const target = join(mkdtempSync(join(root, new Date().toISOString().replace(/:/g,"-") + "-")), "yard.sqlite");
  db.prepare("VACUUM INTO ?").run(target);
  chmodSync(target,0o600);
  const copy = new DatabaseSync(target,{readOnly:true});
  try {
    if (copy.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
        copy.prepare("PRAGMA foreign_key_check").all().length)
      throw new Error("Backup verification failed.");
  } finally { copy.close(); }
  console.log("Verified backup " + target);
} finally { db.close(); }
