import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Setting up analytics tables...");

// Page views — raw events, retained 90 days
db.exec(`
  CREATE TABLE IF NOT EXISTS page_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL,
    entity_type TEXT,
    entity_id INTEGER,
    referrer TEXT,
    device_type TEXT,
    language TEXT,
    session_hash TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
console.log("page_views table created.");

db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_path ON page_views(path)");
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_entity ON page_views(entity_type, entity_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_created ON page_views(created_at)");
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_session ON page_views(session_hash)");

// Search queries — retained 180 days
db.exec(`
  CREATE TABLE IF NOT EXISTS search_queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query TEXT NOT NULL,
    result_count INTEGER DEFAULT 0,
    source TEXT DEFAULT 'instant',
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
console.log("search_queries table created.");

db.exec("CREATE INDEX IF NOT EXISTS idx_search_queries_created ON search_queries(created_at)");

// Daily aggregated analytics — no PII, retained indefinitely
db.exec(`
  CREATE TABLE IF NOT EXISTS analytics_daily (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    total_views INTEGER DEFAULT 0,
    unique_sessions INTEGER DEFAULT 0,
    business_views INTEGER DEFAULT 0,
    search_count INTEGER DEFAULT 0,
    top_pages TEXT,
    top_referrers TEXT,
    device_breakdown TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
console.log("analytics_daily table created.");

db.exec("CREATE INDEX IF NOT EXISTS idx_analytics_daily_date ON analytics_daily(date)");

db.close();
console.log("Analytics setup compleet.");
