import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Setting up profile and claims tables...");

// Profile sessions table (raw SQLite, like admin_sessions)
db.exec(`
  CREATE TABLE IF NOT EXISTS profile_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
console.log("profile_sessions table created.");

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_profile_sessions_expires ON profile_sessions(expires_at)
`);

// Login attempts rate limiting
db.exec(`
  CREATE TABLE IF NOT EXISTS profile_login_attempts (
    phone TEXT NOT NULL,
    attempted_at INTEGER NOT NULL DEFAULT (unixepoch()),
    success INTEGER NOT NULL DEFAULT 0
  )
`);
console.log("profile_login_attempts table created.");

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_login_attempts_phone ON profile_login_attempts(phone, attempted_at)
`);

// Clean up expired sessions
const cleaned = db.prepare("DELETE FROM profile_sessions WHERE expires_at < unixepoch()").run();
if (cleaned.changes > 0) {
	console.log(`${cleaned.changes} verlopen sessie(s) opgeruimd.`);
}

// Add claimed_by column to businesses if not exists
try {
	db.exec("ALTER TABLE businesses ADD COLUMN claimed_by INTEGER");
	console.log("claimed_by column added to businesses.");
} catch {
	// Column already exists
}

const profileCount = db
	.prepare(
		"SELECT COUNT(*) as count FROM sqlite_master WHERE type='table' AND name='profile_users'",
	)
	.get() as { count: number };
console.log(`Profile users table exists: ${profileCount.count > 0}`);

db.close();
console.log("Claims setup compleet.");
