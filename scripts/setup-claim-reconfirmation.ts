import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Setting up claim_reconfirmation_drafts table...");

db.exec(`
  CREATE TABLE IF NOT EXISTS claim_reconfirmation_drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    claim_id INTEGER NOT NULL REFERENCES claims(id),
    business_id INTEGER NOT NULL,
    business_name TEXT NOT NULL,
    to_email TEXT NOT NULL,
    to_name TEXT,
    subject_rendered TEXT NOT NULL,
    body_rendered TEXT NOT NULL,
    confirmation_token TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    sent_at INTEGER,
    confirmed_at INTEGER,
    withdrawn_at INTEGER,
    bounce_reason TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_claim_reconfirmation_status ON claim_reconfirmation_drafts(status)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_claim_reconfirmation_token ON claim_reconfirmation_drafts(confirmation_token)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_claim_reconfirmation_expires ON claim_reconfirmation_drafts(expires_at)",
);
console.log("claim_reconfirmation_drafts table created.");

db.close();
console.log("Setup complete.");
