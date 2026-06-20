"use server";

import {
	authenticateProfileUser,
	createProfileSession,
	isLockedOut,
	normalizePhone,
} from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function profileLoginAction(
	_prevState: { error: string } | null,
	formData: FormData,
): Promise<{ error: string } | null> {
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`profile-login:${ip}`, 10, 900_000); // 10 attempts per 15 min
	if (!success) {
		return { error: "Te veel inlogpogingen. Probeer het over 15 minuten opnieuw." };
	}

	const identifier = formData.get("phone") as string;
	const password = formData.get("password") as string;

	if (!identifier || !password) {
		return { error: "Vul alle velden in." };
	}

	const isEmail = identifier.includes("@");
	const lookupKey = isEmail ? identifier.toLowerCase().trim() : normalizePhone(identifier);

	if (isLockedOut(lookupKey)) {
		return {
			error:
				"Je account is tijdelijk geblokkeerd wegens te veel inlogpogingen. Probeer het over 15 minuten opnieuw.",
		};
	}

	const user = await authenticateProfileUser(identifier, password);

	if (!user) {
		return { error: "Ongeldig e-mailadres, telefoonnummer of wachtwoord." };
	}

	await createProfileSession(user.id);

	const bedrijf = (formData.get("bedrijf") as string)?.trim();
	if (bedrijf) {
		redirect(`/profiel-claimen/zoeken?bedrijf=${encodeURIComponent(bedrijf)}`);
	}
	const vereniging = (formData.get("vereniging") as string)?.trim();
	if (vereniging) {
		redirect(`/profiel-claimen/zoeken?vereniging=${encodeURIComponent(vereniging)}`);
	}
	redirect("/profiel");
}
