import { db } from "@/lib/db";
import { subscribers } from "@/lib/db/schema";
import { notifyNewSubscriber } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

/**
 * GET /api/nieuwsbrief/bevestigen?token=...
 *
 * Double opt-in confirmation handler. Activates a pending subscriber:
 *   - UPDATE subscribers SET status='active', confirmed_at=NOW(), confirm_token=NULL WHERE confirm_token=?
 *
 * Redirects to /nieuwsbrief/bevestigen?status=success|error|already so the user
 * sees a human-readable page instead of raw JSON.
 */
export async function GET(request: Request) {
	const url = new URL(request.url);
	const origin = url.origin;

	// Rate-limit: 20/uur per IP. Voorkomt brute-forcen op tokens (256^32 search space,
	// maar defense-in-depth voor bots/scanners die systematisch token-patterns proberen).
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success: rateOk } = rateLimit(`nb-confirm:${ip}`, 20, 60 * 60 * 1000);
	if (!rateOk) {
		return NextResponse.redirect(`${origin}/nieuwsbrief/bevestigen?status=rate_limit`, 303);
	}

	const token = url.searchParams.get("token")?.trim();
	if (!token || token.length !== 64 || !/^[0-9a-f]+$/i.test(token)) {
		return NextResponse.redirect(`${origin}/nieuwsbrief/bevestigen?status=error`, 303);
	}

	try {
		const subscriber = db
			.select()
			.from(subscribers)
			.where(eq(subscribers.confirmToken, token))
			.get();

		if (!subscriber) {
			// Token not found. Could be: (a) never existed, (b) already used (we clear it on confirm),
			// or (c) expired/re-issued. We can't distinguish (a) from (b) once the token is cleared,
			// so we show a generic "already confirmed or invalid" state.
			return NextResponse.redirect(`${origin}/nieuwsbrief/bevestigen?status=already`, 303);
		}

		// Token lifetime: 30 dagen. Mail-tekst noemt dezelfde window.
		const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
		if (subscriber.createdAt.getTime() + THIRTY_DAYS_MS < Date.now()) {
			// Expired. Clear the stale token so it can't be reused indefinitely.
			db.update(subscribers)
				.set({ confirmToken: null })
				.where(eq(subscribers.id, subscriber.id))
				.run();
			return NextResponse.redirect(`${origin}/nieuwsbrief/bevestigen?status=expired`, 303);
		}

		// Activate. Clearing confirm_token ensures the link is single-use.
		db.update(subscribers)
			.set({
				status: "active",
				confirmedAt: new Date(),
				confirmToken: null,
				unsubscribedAt: null,
			})
			.where(eq(subscribers.id, subscriber.id))
			.run();

		// Telegram notification moves here (was previously on initial POST) so we
		// only notify on *confirmed* opt-ins, not abandoned signups.
		notifyNewSubscriber({
			email: subscriber.email,
			gemeente: subscriber.gemeente ?? undefined,
		}).catch(() => {});

		return NextResponse.redirect(`${origin}/nieuwsbrief/bevestigen?status=success`, 303);
	} catch (error) {
		console.error("Nieuwsbrief bevestigen error:", error);
		return NextResponse.redirect(`${origin}/nieuwsbrief/bevestigen?status=error`, 303);
	}
}
