import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { db, sqlite } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const SESSION_COOKIE = "admin_session";
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours in seconds

function hashToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

// Password hashing with scrypt
export async function hashPassword(password: string): Promise<string> {
	return new Promise((resolve, reject) => {
		const salt = randomBytes(16).toString("hex");
		scrypt(password, salt, 64, (err, derivedKey) => {
			if (err) reject(err);
			resolve(`${salt}:${derivedKey.toString("hex")}`);
		});
	});
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
	return new Promise((resolve, reject) => {
		const [salt, key] = hash.split(":");
		scrypt(password, salt, 64, (err, derivedKey) => {
			if (err) reject(err);
			resolve(timingSafeEqual(Buffer.from(key, "hex"), derivedKey));
		});
	});
}

// Session management using raw better-sqlite3 for the sessions table
export async function createSession(userId: number): Promise<void> {
	const token = randomBytes(32).toString("hex");
	const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;

	sqlite
		.prepare("INSERT INTO admin_sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
		.run(hashToken(token), userId, expiresAt);

	const cookieStore = await cookies();
	cookieStore.set(SESSION_COOKIE, token, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		maxAge: SESSION_MAX_AGE,
		path: "/",
	});
}

export async function validateSession(): Promise<{ id: number; username: string } | null> {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE)?.value;

	if (!token) return null;

	const now = Math.floor(Date.now() / 1000);

	const result = sqlite
		.prepare(
			"SELECT au.id, au.username FROM admin_sessions s JOIN admin_users au ON au.id = s.user_id WHERE s.token = ? AND s.expires_at > ?",
		)
		.get(hashToken(token), now) as { id: number; username: string } | undefined;

	return result ?? null;
}

/**
 * Voor elke admin server action: een server action is een open endpoint, ook als de pagina achter de login staat.
 * Zonder geldige sessie: naar de login (de action doet niets).
 */
export async function requireAdmin(): Promise<{ id: number; username: string }> {
	const user = await validateSession();
	if (!user) redirect("/admin/login");
	return user;
}

export async function destroySession(): Promise<void> {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE)?.value;

	if (token) {
		sqlite.prepare("DELETE FROM admin_sessions WHERE token = ?").run(hashToken(token));
	}

	cookieStore.delete(SESSION_COOKIE);
}

export async function authenticateUser(
	username: string,
	password: string,
): Promise<{ id: number; username: string } | null> {
	const user = db.select().from(adminUsers).where(eq(adminUsers.username, username)).get();

	if (!user) return null;

	const valid = await verifyPassword(password, user.passwordHash);
	if (!valid) return null;

	return { id: user.id, username: user.username };
}
