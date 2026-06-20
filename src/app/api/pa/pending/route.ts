import { timingSafeEqual } from "node:crypto";
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * Read-only integratie-endpoint voor de externe PA-brein-service.
 *
 * Geeft een gestructureerd overzicht van openstaande admin-items terug, zodat
 * de PA "wat ligt er open bij OidK?" kan beantwoorden naast Richards andere
 * domeinen (mail/agenda/taken). De PA voert hier NIETS uit — modereren blijft
 * via OidK's eigen Telegram-bot. Hergebruikt dezelfde tellingen als het
 * `/pending`-botcommando (zie buildPendingMessage in lib/notifications).
 *
 * Auth: header `Authorization: Bearer <PA_INTEGRATION_SECRET>` (timing-safe).
 */

export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
	const secret = process.env.PA_INTEGRATION_SECRET;
	if (!secret) return false;
	const header = request.headers.get("authorization") ?? "";
	const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
	if (presented.length !== secret.length) return false;
	return timingSafeEqual(Buffer.from(presented), Buffer.from(secret));
}

function count(query: string, ...params: unknown[]): number {
	const row = sqlite.prepare(query).get(...params) as { c: number } | undefined;
	return row?.c ?? 0;
}

export async function GET(request: Request) {
	if (!authorized(request)) {
		return NextResponse.json({ error: "unauthorized" }, { status: 401 });
	}

	const registrations = count("SELECT count(*) as c FROM businesses WHERE status = 'pending'");
	const claims = count("SELECT count(*) as c FROM claims WHERE status = 'pending'");
	const feed_items = count("SELECT count(*) as c FROM feed_items WHERE status = 'pending'");
	const news_drafts = count("SELECT count(*) as c FROM entity_news WHERE status = 'draft'");
	const event_drafts = count("SELECT count(*) as c FROM events WHERE status = 'draft'");
	const business_reports = count(
		"SELECT count(*) as c FROM business_reports WHERE status = 'open'",
	);
	const content_reports = count("SELECT count(*) as c FROM content_reports WHERE status = 'open'");
	const feedback_open = count("SELECT count(*) as c FROM feedback WHERE status = 'open'");
	// Ongelezen berichten in admin-inbox-gesprekken (admin = sender_id 0).
	const inbox_unread = count(
		`SELECT count(*) as c FROM conversation_messages m
		 JOIN conversations c ON c.id = m.conversation_id
		 WHERE c.is_admin_thread = 1 AND m.read_at IS NULL AND m.sender_id != 0`,
	);

	const moderation = registrations + claims + feed_items + news_drafts + event_drafts;
	const reports = business_reports + content_reports + feedback_open;
	const total = moderation + reports + inbox_unread;

	return NextResponse.json({
		total,
		moderation: {
			registrations,
			claims,
			feed_items,
			news_drafts,
			event_drafts,
		},
		reports: { business_reports, content_reports, feedback_open },
		inbox_unread,
		generated_at: new Date().toISOString(),
	});
}
