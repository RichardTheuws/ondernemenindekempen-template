import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { subscribers } from "@/lib/db/schema";
import { sendSubscriptionConfirmEmail } from "@/lib/email";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(ip, 5, 60_000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel aanvragen. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	try {
		const body = await request.json();

		// Trim all string inputs
		for (const key of Object.keys(body)) {
			if (typeof body[key] === "string") {
				body[key] = body[key].trim();
			}
		}

		// Validate email
		const email = body.email?.toLowerCase();
		if (!email || email.length === 0) {
			return NextResponse.json({ error: "E-mailadres is verplicht" }, { status: 400 });
		}
		if (email.length > 254) {
			return NextResponse.json(
				{ error: "E-mailadres mag maximaal 254 tekens bevatten" },
				{ status: 400 },
			);
		}
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			return NextResponse.json({ error: "Ongeldig e-mailadres" }, { status: 400 });
		}

		// Validate optional name and gemeente length
		if (body.name && typeof body.name === "string" && body.name.length > 200) {
			return NextResponse.json({ error: "Naam mag maximaal 200 tekens bevatten" }, { status: 400 });
		}
		if (body.gemeente && typeof body.gemeente === "string" && body.gemeente.length > 200) {
			return NextResponse.json(
				{ error: "Gemeente mag maximaal 200 tekens bevatten" },
				{ status: 400 },
			);
		}

		// Double opt-in confirmation token (32 bytes = 64 hex chars)
		const confirmToken = randomBytes(32).toString("hex");

		// Check if already subscribed
		const existing = db.select().from(subscribers).where(eq(subscribers.email, email)).get();

		if (existing) {
			if (existing.status === "active") {
				return NextResponse.json({ error: "Dit e-mailadres is al ingeschreven" }, { status: 409 });
			}

			// Re-subscribe (after unsubscribe) OR re-trigger confirmation (still pending).
			// In both cases we force the user back through double opt-in with a fresh token.
			db.update(subscribers)
				.set({
					status: "pending",
					name: body.name?.trim() || existing.name,
					gemeente: body.gemeente?.trim() || existing.gemeente,
					confirmToken,
					confirmedAt: null,
					unsubscribedAt: null,
				})
				.where(eq(subscribers.id, existing.id))
				.run();

			sendSubscriptionConfirmEmail(email, confirmToken).catch(() => {});

			return NextResponse.json({ success: true, pending: true }, { status: 200 });
		}

		// Create new subscriber in pending state — becomes active only after confirm click
		const token = randomBytes(32).toString("hex"); // unsubscribe token (used post-confirmation)

		db.insert(subscribers)
			.values({
				email,
				name: body.name?.trim() || null,
				gemeente: body.gemeente?.trim() || null,
				token,
				confirmToken,
				status: "pending",
			})
			.run();

		// Confirmation email (fire-and-forget)
		sendSubscriptionConfirmEmail(email, confirmToken).catch(() => {});

		// Telegram notification is deferred to confirm-route: we only notify on confirmed subscribers
		// to avoid noise from abandoned/bounced opt-ins.

		return NextResponse.json({ success: true, pending: true }, { status: 201 });
	} catch (error) {
		console.error("Nieuwsbrief inschrijving error:", error);
		return NextResponse.json(
			{ error: "Er ging iets mis bij het verwerken van je inschrijving" },
			{ status: 500 },
		);
	}
}
