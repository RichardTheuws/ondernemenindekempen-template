import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Setting up Web Vitals tables...");

// Raw beacon events — retained 7 days then purged. Geen persoonsgegevens, alleen
// (route_pattern, metric, value, rating, session_hash). De session_hash komt uit
// dezelfde dagelijks-rouleerende hash als page_views.
db.exec(`
  CREATE TABLE IF NOT EXISTS web_vitals_raw (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL,
    route_pattern TEXT NOT NULL,
    metric TEXT NOT NULL,
    value REAL NOT NULL,
    rating TEXT NOT NULL,
    device_type TEXT,
    session_hash TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_web_vitals_raw_created ON web_vitals_raw(created_at)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_web_vitals_raw_pattern_metric ON web_vitals_raw(route_pattern, metric)",
);
console.log("web_vitals_raw table created.");

// Daily aggregates per (date, route_pattern, metric) — retained 90 days zoals
// analytics_daily. p50/p75/p95 berekend uit raw via JSON aggregaten.
db.exec(`
  CREATE TABLE IF NOT EXISTS web_vitals_daily (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    route_pattern TEXT NOT NULL,
    metric TEXT NOT NULL,
    samples INTEGER NOT NULL DEFAULT 0,
    p50 REAL,
    p75 REAL,
    p95 REAL,
    good_count INTEGER NOT NULL DEFAULT 0,
    needs_improvement_count INTEGER NOT NULL DEFAULT 0,
    poor_count INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(date, route_pattern, metric)
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_web_vitals_daily_date ON web_vitals_daily(date)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_web_vitals_daily_pattern ON web_vitals_daily(route_pattern, metric)",
);
console.log("web_vitals_daily table created.");

db.close();
console.log("Web Vitals setup compleet.");
