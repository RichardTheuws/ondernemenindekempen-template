import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Setting up subscribers table...");

db.exec(`
  CREATE TABLE IF NOT EXISTS subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    gemeente TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    token TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    unsubscribed_at INTEGER
  )
`);

console.log("Subscribers table created successfully.");

const count = db.prepare("SELECT COUNT(*) as count FROM subscribers").get() as { count: number };
console.log(`Current subscribers: ${count.count}`);

db.close();
