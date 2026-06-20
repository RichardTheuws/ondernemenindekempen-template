"use server";

import { hashPassword, validateSession, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { adminUsers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function changePasswordAction(
	_prevState: { error?: string; success?: boolean } | null,
	formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const currentPassword = formData.get("currentPassword") as string;
	const newPassword = formData.get("newPassword") as string;
	const confirmPassword = formData.get("confirmPassword") as string;

	if (!currentPassword || !newPassword || !confirmPassword) {
		return { error: "Alle velden zijn verplicht" };
	}

	if (newPassword.length < 8) {
		return { error: "Nieuw wachtwoord moet minimaal 8 tekens bevatten" };
	}

	if (newPassword !== confirmPassword) {
		return { error: "Nieuwe wachtwoorden komen niet overeen" };
	}

	const dbUser = db.select().from(adminUsers).where(eq(adminUsers.id, user.id)).get();

	if (!dbUser) return { error: "Gebruiker niet gevonden" };

	const valid = await verifyPassword(currentPassword, dbUser.passwordHash);
	if (!valid) return { error: "Huidig wachtwoord is onjuist" };

	const newHash = await hashPassword(newPassword);

	db.update(adminUsers).set({ passwordHash: newHash }).where(eq(adminUsers.id, user.id)).run();

	return { success: true };
}
