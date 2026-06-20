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
	const username = process.argv[2];
	const password = process.argv[3];

	if (!username || !password) {
		console.error("Usage: tsx scripts/reset-admin.ts <username> <password>");
		process.exit(1);
	}

	const hash = await hashPassword(password);

	const existing = db.prepare("SELECT id FROM admin_users WHERE id = 1").get() as
		| { id: number }
		| undefined;

	if (existing) {
		db.prepare("UPDATE admin_users SET username = ?, password_hash = ? WHERE id = 1").run(
			username,
			hash,
		);
		console.log("Admin account bijgewerkt:");
	} else {
		db.prepare("INSERT INTO admin_users (username, password_hash) VALUES (?, ?)").run(
			username,
			hash,
		);
		console.log("Admin account aangemaakt:");
	}

	console.log(`  Gebruiker: ${username}`);
	console.log("  Wachtwoord: (zoals opgegeven)");

	db.close();
}

main().catch(console.error);
