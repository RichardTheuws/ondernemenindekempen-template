"use server";

import { randomInt } from "node:crypto";
import { hashPassword } from "@/lib/auth";
import { db, sqlite } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { sendPasswordResetEmail } from "@/lib/email";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

const CODE_EXPIRY_SECONDS = 15 * 60;
const MAX_REQUESTS_PER_HOUR = 3;

type RequestCodeState = { error?: string; success?: boolean; email?: string } | null;
type ResetState = { error?: string } | null;

export async function requestResetCode(
	_prev: RequestCodeState,
	formData: FormData,
): Promise<RequestCodeState> {
	const email = (formData.get("email") as string)?.trim().toLowerCase();
	if (!email || !email.includes("@")) {
		return { error: "Voer een geldig e-mailadres in." };
	}

	const user = db
		.select({ id: adminUsers.id, username: adminUsers.username })
		.from(adminUsers)
		.where(eq(adminUsers.username, email))
		.get();

	if (!user) {
		// Always return success to prevent user enumeration
		return { success: true, email };
	}

	const hourAgo = Math.floor(Date.now() / 1000) - 3600;
	const recentRequests = sqlite
		.prepare(
			"SELECT COUNT(*) as count FROM admin_reset_codes WHERE username = ? AND created_at > ?",
		)
		.get(email, hourAgo) as { count: number };

	if (recentRequests.count >= MAX_REQUESTS_PER_HOUR) {
		return { error: "Te veel verzoeken. Probeer het over een uur opnieuw." };
	}

	const code = randomInt(100000, 999999).toString();
	const expiresAt = Math.floor(Date.now() / 1000) + CODE_EXPIRY_SECONDS;

	sqlite
		.prepare("INSERT INTO admin_reset_codes (username, code, expires_at) VALUES (?, ?, ?)")
		.run(email, code, expiresAt);

	const sent = await sendPasswordResetEmail(email, code);
	if (!sent) {
		return { error: "E-mail kon niet worden verstuurd. Probeer het later opnieuw." };
	}

	return { success: true, email };
}

export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
	const email = formData.get("email") as string;
	const code = formData.get("code") as string;
	const password = formData.get("password") as string;
	const passwordConfirm = formData.get("passwordConfirm") as string;

	if (!email || !code || !password) return { error: "Vul alle velden in." };
	if (password.length < 8) return { error: "Wachtwoord moet minimaal 8 tekens lang zijn." };
	if (password !== passwordConfirm) return { error: "Wachtwoorden komen niet overeen." };

	const now = Math.floor(Date.now() / 1000);

	const resetCode = sqlite
		.prepare(
			"SELECT id FROM admin_reset_codes WHERE username = ? AND code = ? AND expires_at > ? AND used = 0 ORDER BY created_at DESC LIMIT 1",
		)
		.get(email, code, now) as { id: number } | undefined;

	if (!resetCode) return { error: "Ongeldige of verlopen code. Vraag een nieuwe code aan." };

	// Mark all codes for this user as used
	sqlite.prepare("UPDATE admin_reset_codes SET used = 1 WHERE username = ?").run(email);

	const passwordHash = await hashPassword(password);
	db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.username, email)).run();

	// Clear all admin sessions for this user
	const user = db
		.select({ id: adminUsers.id })
		.from(adminUsers)
		.where(eq(adminUsers.username, email))
		.get();
	if (user) {
		sqlite.prepare("DELETE FROM admin_sessions WHERE user_id = ?").run(user.id);
	}

	redirect("/admin/login?reset=success");
}
