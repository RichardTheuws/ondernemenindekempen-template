import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { db, sqlite } from "@/lib/db";
import { profileUsers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";

const SESSION_COOKIE = "profile_session";
const SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60; // 15 minutes in seconds

function hashToken(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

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

export async function createProfileSession(userId: number): Promise<void> {
	const token = randomBytes(32).toString("hex");
	const expiresAt = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;

	sqlite
		.prepare("INSERT INTO profile_sessions (token, user_id, expires_at) VALUES (?, ?, ?)")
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

export async function validateProfileSession(): Promise<{
	id: number;
	name: string;
	phone: string;
} | null> {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE)?.value;

	if (!token) return null;

	const now = Math.floor(Date.now() / 1000);

	const result = sqlite
		.prepare(
			"SELECT pu.id, pu.name, pu.phone FROM profile_sessions s JOIN profile_users pu ON pu.id = s.user_id WHERE s.token = ? AND s.expires_at > ? AND pu.status = 'active'",
		)
		.get(hashToken(token), now) as { id: number; name: string; phone: string } | undefined;

	return result ?? null;
}

export async function destroyProfileSession(): Promise<void> {
	const cookieStore = await cookies();
	const token = cookieStore.get(SESSION_COOKIE)?.value;

	if (token) {
		sqlite.prepare("DELETE FROM profile_sessions WHERE token = ?").run(hashToken(token));
	}

	cookieStore.delete(SESSION_COOKIE);
}

/**
 * Check if phone is locked out from too many failed login attempts.
 */
export function isLockedOut(phone: string): boolean {
	const cutoff = Math.floor(Date.now() / 1000) - LOCKOUT_DURATION;

	const result = sqlite
		.prepare(
			"SELECT COUNT(*) as count FROM profile_login_attempts WHERE phone = ? AND attempted_at > ? AND success = 0",
		)
		.get(phone, cutoff) as { count: number };

	return result.count >= MAX_LOGIN_ATTEMPTS;
}

/**
 * Record a login attempt.
 */
export function recordLoginAttempt(phone: string, success: boolean): void {
	sqlite
		.prepare("INSERT INTO profile_login_attempts (phone, success) VALUES (?, ?)")
		.run(phone, success ? 1 : 0);
}

/**
 * Normalize phone number to E.164 format.
 * Accepts: 0612345678, +31612345678, 0032412345678, +32412345678
 */
export function normalizePhone(phone: string): string {
	const cleaned = phone.replace(/[\s\-().]/g, "");

	// Already E.164
	if (/^\+\d{10,15}$/.test(cleaned)) return cleaned;

	// Belgian: 04xx or 032
	if (/^0032/.test(cleaned)) return `+${cleaned.slice(2)}`;
	if (/^04\d{8}$/.test(cleaned)) return `+32${cleaned.slice(1)}`;

	// Dutch: 06, 07, or other local
	if (/^06\d{8}$/.test(cleaned)) return `+31${cleaned.slice(1)}`;
	if (/^07\d{8}$/.test(cleaned)) return `+31${cleaned.slice(1)}`;
	if (/^0\d{9}$/.test(cleaned)) return `+31${cleaned.slice(1)}`;

	// 0031 prefix
	if (/^0031/.test(cleaned)) return `+${cleaned.slice(2)}`;

	return cleaned;
}

export async function authenticateProfileUser(
	identifier: string,
	password: string,
): Promise<{ id: number; name: string; phone: string } | null> {
	// Allow login with email or phone
	const isEmail = identifier.includes("@");
	const lookupKey = isEmail ? identifier.toLowerCase().trim() : normalizePhone(identifier);

	if (isLockedOut(lookupKey)) return null;

	const user = isEmail
		? db.select().from(profileUsers).where(eq(profileUsers.email, lookupKey)).get()
		: db.select().from(profileUsers).where(eq(profileUsers.phone, lookupKey)).get();

	if (!user || user.status !== "active") {
		recordLoginAttempt(lookupKey, false);
		return null;
	}

	const valid = await verifyPassword(password, user.passwordHash);
	if (!valid) {
		recordLoginAttempt(lookupKey, false);
		return null;
	}

	recordLoginAttempt(lookupKey, true);
	return { id: user.id, name: user.name, phone: user.phone };
}
