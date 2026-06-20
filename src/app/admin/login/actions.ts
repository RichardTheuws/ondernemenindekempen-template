"use server";

import { authenticateUser, createSession } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

export async function loginAction(
	_prevState: { error: string } | null,
	formData: FormData,
): Promise<{ error: string } | null> {
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`admin-login:${ip}`, 5, 900_000); // 5 attempts per 15 min
	if (!success) {
		return { error: "Te veel inlogpogingen. Probeer het over 15 minuten opnieuw." };
	}

	const username = formData.get("username") as string;
	const password = formData.get("password") as string;

	if (!username || !password) {
		return { error: "Vul alle velden in" };
	}

	const user = await authenticateUser(username, password);

	if (!user) {
		return { error: "Ongeldige inloggegevens" };
	}

	await createSession(user.id);
	redirect("/admin");
}
