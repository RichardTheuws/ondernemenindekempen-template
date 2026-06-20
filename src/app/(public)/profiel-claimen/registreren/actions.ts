"use server";

import { db } from "@/lib/db";
import { profileUsers } from "@/lib/db/schema";
import { sendWelcomeEmail } from "@/lib/email";
import { notifyProfileRegistration } from "@/lib/notifications";
import { createProfileSession, hashPassword, normalizePhone } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

interface RegisterState {
	error?: string;
	fieldErrors?: Record<string, string>;
}

export async function registerAction(
	_prevState: RegisterState | null,
	formData: FormData,
): Promise<RegisterState | null> {
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`register:${ip}`, 3, 3_600_000); // 3 per hour
	if (!success) {
		return { error: "Te veel registratiepogingen. Probeer het over een uur opnieuw." };
	}

	const name = (formData.get("name") as string)?.trim();
	const email = (formData.get("email") as string)?.trim().toLowerCase();
	const phone = (formData.get("phone") as string)?.trim();
	const password = formData.get("password") as string;
	const passwordConfirm = formData.get("passwordConfirm") as string;
	const honeypot = formData.get("company_website") as string;
	const consent = formData.get("consent") as string | null;

	// Honeypot check
	if (honeypot) {
		return { error: "Er ging iets mis. Probeer het opnieuw." };
	}

	// Validation
	const fieldErrors: Record<string, string> = {};

	if (!name || name.length < 2) {
		fieldErrors.name = "Naam is verplicht (minimaal 2 karakters).";
	}

	if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		fieldErrors.email = "Vul een geldig e-mailadres in.";
	}

	if (!phone || phone.length < 8) {
		fieldErrors.phone = "Vul een geldig telefoonnummer in.";
	}

	if (!password || password.length < 8) {
		fieldErrors.password = "Wachtwoord moet minimaal 8 karakters bevatten.";
	}

	if (password !== passwordConfirm) {
		fieldErrors.passwordConfirm = "Wachtwoorden komen niet overeen.";
	}

	// AVG art. 7 lid 1 — expliciete toestemming is verplicht
	if (consent !== "on") {
		fieldErrors.consent =
			"Je moet akkoord gaan met het privacybeleid en de gebruiksvoorwaarden om een account aan te maken.";
	}

	if (Object.keys(fieldErrors).length > 0) {
		return { fieldErrors };
	}

	const normalized = normalizePhone(phone);

	// Check uniqueness
	const existing = db
		.select({ id: profileUsers.id })
		.from(profileUsers)
		.where(eq(profileUsers.phone, normalized))
		.get();

	if (existing) {
		return { fieldErrors: { phone: "Dit telefoonnummer is al geregistreerd." } };
	}

	// Create user
	const passwordHash = await hashPassword(password);
	const result = db
		.insert(profileUsers)
		.values({
			name,
			email,
			phone: normalized,
			passwordHash,
			// AVG art. 7 lid 1 — aantoonbare toestemming: timestamp vastleggen
			consentedAt: new Date(),
		})
		.returning({ id: profileUsers.id })
		.get();

	// Welcome email (fire-and-forget)
	if (email) {
		sendWelcomeEmail(email, name).catch(() => {});
	}

	// Telegram notification (fire-and-forget)
	notifyProfileRegistration({ name, phone: normalized, email }).catch(() => {});

	// Auto-login
	await createProfileSession(result.id);

	const bedrijf = (formData.get("bedrijf") as string)?.trim();
	const vereniging = (formData.get("vereniging") as string)?.trim();
	const redirectUrl = bedrijf
		? `/profiel-claimen/zoeken?registered=1&bedrijf=${encodeURIComponent(bedrijf)}`
		: vereniging
			? `/profiel-claimen/zoeken?registered=1&vereniging=${encodeURIComponent(vereniging)}`
			: "/profiel-claimen/zoeken?registered=1";
	redirect(redirectUrl);
}
