"use server";

import { db } from "@/lib/db";
import { profileUsers } from "@/lib/db/schema";
import {
	hashPassword,
	normalizePhone,
	validateProfileSession,
	verifyPassword,
} from "@/lib/profile-auth";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

interface FormState {
	success: boolean;
	error: string | null;
}

export async function updatePersonalInfo(_prev: FormState, formData: FormData): Promise<FormState> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const name = (formData.get("name") as string)?.trim();
	const email = (formData.get("email") as string)?.trim() || null;
	const phone = (formData.get("phone") as string)?.trim();

	if (!name) {
		return { success: false, error: "Naam is verplicht." };
	}
	if (!phone) {
		return { success: false, error: "Telefoonnummer is verplicht." };
	}

	// Validate email format if provided
	if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return { success: false, error: "Ongeldig e-mailadres." };
	}

	const normalizedPhone = normalizePhone(phone);

	// Check phone uniqueness if changed
	if (normalizedPhone !== session.phone) {
		const existing = db
			.select({ id: profileUsers.id })
			.from(profileUsers)
			.where(eq(profileUsers.phone, normalizedPhone))
			.get();

		if (existing && existing.id !== session.id) {
			return {
				success: false,
				error: "Dit telefoonnummer is al in gebruik door een ander account.",
			};
		}
	}

	db.update(profileUsers)
		.set({
			name,
			email,
			phone: normalizedPhone,
			updatedAt: new Date(),
		})
		.where(eq(profileUsers.id, session.id))
		.run();

	revalidatePath("/profiel/instellingen");
	revalidatePath("/profiel");
	return { success: true, error: null };
}

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const currentPassword = formData.get("currentPassword") as string;
	const newPassword = formData.get("newPassword") as string;
	const confirmPassword = formData.get("confirmPassword") as string;

	if (!currentPassword || !newPassword || !confirmPassword) {
		return { success: false, error: "Alle velden zijn verplicht." };
	}

	if (newPassword.length < 8) {
		return {
			success: false,
			error: "Nieuw wachtwoord moet minimaal 8 tekens zijn.",
		};
	}

	if (newPassword !== confirmPassword) {
		return { success: false, error: "Wachtwoorden komen niet overeen." };
	}

	// Get current hash
	const user = db
		.select({ passwordHash: profileUsers.passwordHash })
		.from(profileUsers)
		.where(eq(profileUsers.id, session.id))
		.get();

	if (!user) {
		return { success: false, error: "Gebruiker niet gevonden." };
	}

	const valid = await verifyPassword(currentPassword, user.passwordHash);
	if (!valid) {
		return { success: false, error: "Huidig wachtwoord is onjuist." };
	}

	const newHash = await hashPassword(newPassword);

	db.update(profileUsers)
		.set({
			passwordHash: newHash,
			updatedAt: new Date(),
		})
		.where(eq(profileUsers.id, session.id))
		.run();

	return { success: true, error: null };
}
