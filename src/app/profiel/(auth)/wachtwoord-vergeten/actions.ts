"use server";

import { randomInt } from "node:crypto";
import { db, sqlite } from "@/lib/db";
import { profileUsers } from "@/lib/db/schema";
import { sendPasswordResetEmail } from "@/lib/email";
import { hashPassword, normalizePhone } from "@/lib/profile-auth";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

const CODE_EXPIRY_SECONDS = 15 * 60;
const MAX_REQUESTS_PER_HOUR = 3;

type RequestCodeState = {
	error?: string;
	success?: boolean;
	phone?: string;
	displayIdentifier?: string;
} | null;
type ResetState = { error?: string } | null;

export async function requestResetCode(
	_prev: RequestCodeState,
	formData: FormData,
): Promise<RequestCodeState> {
	const identifier = (formData.get("phone") as string)?.trim();
	if (!identifier || identifier.length < 5) {
		return { error: "Voer een geldig e-mailadres of telefoonnummer in." };
	}

	const isEmail = identifier.includes("@");
	const lookupKey = isEmail ? identifier.toLowerCase() : normalizePhone(identifier);

	const user = isEmail
		? db
				.select({ id: profileUsers.id, email: profileUsers.email, phone: profileUsers.phone })
				.from(profileUsers)
				.where(eq(profileUsers.email, lookupKey))
				.get()
		: db
				.select({ id: profileUsers.id, email: profileUsers.email, phone: profileUsers.phone })
				.from(profileUsers)
				.where(eq(profileUsers.phone, lookupKey))
				.get();

	// Use the user's phone for reset code storage (consistent key)
	const normalized = user?.phone ?? lookupKey;

	if (!user || !user.email) {
		return { success: true, phone: normalized, displayIdentifier: identifier };
	}

	const hourAgo = Math.floor(Date.now() / 1000) - 3600;
	const recentRequests = sqlite
		.prepare(
			"SELECT COUNT(*) as count FROM password_reset_codes WHERE phone = ? AND created_at > ?",
		)
		.get(normalized, hourAgo) as { count: number };

	if (recentRequests.count >= MAX_REQUESTS_PER_HOUR) {
		return { error: "Te veel verzoeken. Probeer het over een uur opnieuw." };
	}

	const code = randomInt(100000, 999999).toString();
	const expiresAt = Math.floor(Date.now() / 1000) + CODE_EXPIRY_SECONDS;

	sqlite
		.prepare("INSERT INTO password_reset_codes (phone, code, expires_at) VALUES (?, ?, ?)")
		.run(normalized, code, expiresAt);

	const sent = await sendPasswordResetEmail(user.email, code);
	if (!sent) {
		return { error: "E-mail kon niet worden verstuurd. Neem contact op met de beheerder." };
	}

	return { success: true, phone: normalized, displayIdentifier: identifier };
}

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
	const phone = formData.get("phone") as string;
	const code = formData.get("code") as string;
	const password = formData.get("password") as string;
	const passwordConfirm = formData.get("passwordConfirm") as string;

	if (!phone || !code || !password) return { error: "Vul alle velden in." };
	if (password.length < 8) return { error: "Wachtwoord moet minimaal 8 tekens lang zijn." };
	if (password !== passwordConfirm) return { error: "Wachtwoorden komen niet overeen." };

	const normalized = normalizePhone(phone);
	const now = Math.floor(Date.now() / 1000);

	const resetCode = sqlite
		.prepare(
			"SELECT id FROM password_reset_codes WHERE phone = ? AND code = ? AND expires_at > ? AND used = 0 ORDER BY created_at DESC LIMIT 1",
		)
		.get(normalized, code, now) as { id: number } | undefined;

	if (!resetCode) return { error: "Ongeldige of verlopen code. Vraag een nieuwe code aan." };

	sqlite.prepare("UPDATE password_reset_codes SET used = 1 WHERE phone = ?").run(normalized);

	const passwordHash = await hashPassword(password);
	db.update(profileUsers)
		.set({ passwordHash, updatedAt: new Date() })
		.where(eq(profileUsers.phone, normalized))
		.run();

	const user = db
		.select({ id: profileUsers.id })
		.from(profileUsers)
		.where(eq(profileUsers.phone, normalized))
		.get();
	if (user) {
		sqlite.prepare("DELETE FROM profile_sessions WHERE user_id = ?").run(user.id);
	}

	redirect("/profiel/login?reset=success");
}
