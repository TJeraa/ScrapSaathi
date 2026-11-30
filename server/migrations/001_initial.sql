PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, aliases TEXT NOT NULL DEFAULT '[]', city TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS agreements (id TEXT PRIMARY KEY, supplier_id TEXT NOT NULL REFERENCES suppliers(id), material TEXT NOT NULL, agreed_g INTEGER NOT NULL CHECK(agreed_g > 0), rate_paise_per_kg INTEGER NOT NULL CHECK(rate_paise_per_kg > 0), source_transcript TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, agreement_id TEXT NOT NULL REFERENCES agreements(id), kind TEXT NOT NULL CHECK(kind IN ('delivery','deduction','payment','correction')), data TEXT NOT NULL, source_transcript TEXT NOT NULL, created_at TEXT NOT NULL, idempotency_key TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY, intent TEXT NOT NULL, supplier_id TEXT, agreement_id TEXT, fields TEXT NOT NULL, transcript TEXT NOT NULL, question TEXT, choices TEXT NOT NULL DEFAULT '[]', status TEXT NOT NULL CHECK(status IN ('open','cancelled','saved')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL, save_key TEXT NOT NULL UNIQUE, saved_record_id TEXT);
CREATE INDEX IF NOT EXISTS idx_agreements_supplier ON agreements(supplier_id);
CREATE INDEX IF NOT EXISTS idx_events_agreement ON events(agreement_id,created_at);
