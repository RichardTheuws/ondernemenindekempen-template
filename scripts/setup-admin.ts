import { randomBytes, scrypt } from "node:crypto";
import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

function hashPassword(password: string): Promise<string> {
	return new Promise((resolve, reject) => {
		const salt = randomBytes(16).toString("hex");
		scrypt(password, salt, 64, (err, derivedKey) => {
			if (err) reject(err);
			resolve(`${salt}:${derivedKey.toString("hex")}`);
		});
	});
}

async function main() {
	console.log("Setting up admin tables...");

	// Create admin_users table
	db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )
  `);
	console.log("admin_users table created.");

	// Create admin_sessions table
	db.exec(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL DEFAULT (unixepoch())
    )
  `);
	console.log("admin_sessions table created.");

	// Create index for session cleanup
	db.exec(`
    CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions(expires_at)
  `);

	// Check if admin user exists
	const existing = db.prepare("SELECT COUNT(*) as count FROM admin_users").get() as {
		count: number;
	};

	if (existing.count === 0) {
		// Generate random password
		const password = randomBytes(12).toString("base64url");
		const hash = await hashPassword(password);

		db.prepare("INSERT INTO admin_users (username, password_hash) VALUES (?, ?)").run(
			"admin",
			hash,
		);

		console.log("\n========================================");
		console.log("  Admin account aangemaakt:");
		console.log("  Gebruiker: admin");
		console.log(`  Wachtwoord: ${password}`);
		console.log("  BEWAAR DIT WACHTWOORD!");
		console.log("========================================\n");
	} else {
		console.log(`Admin users: ${existing.count} (geen nieuw account aangemaakt)`);
	}

	// Clean up expired sessions
	const cleaned = db.prepare("DELETE FROM admin_sessions WHERE expires_at < unixepoch()").run();
	if (cleaned.changes > 0) {
		console.log(`${cleaned.changes} verlopen sessie(s) opgeruimd.`);
	}

	db.close();
	console.log("Admin setup compleet.");
}

main().catch(console.error);
