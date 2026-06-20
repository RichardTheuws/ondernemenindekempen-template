import { createHmac, timingSafeEqual } from "node:crypto";
import { db, sqlite } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

function sanitizeHtml(html: string): string {
	return html
		.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
		.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, "")
		.replace(/\bon\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*)/gi, "")
		.replace(/javascript\s*:/gi, "blocked:")
		.replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, "")
		.replace(/<embed\b[^>]*\/?>/gi, "");
}

const WEBHOOK_SECRET = process.env.INBOUND_WEBHOOK_SECRET;

function verifySignature(body: string, signature: string): boolean {
	if (!WEBHOOK_SECRET) return false;
	const expected = createHmac("sha256", WEBHOOK_SECRET).update(body).digest("hex");
	try {
		return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
	} catch {
		return false;
	}
}

function findEntityByEmail(
	email: string,
): { entityType: string; entityId: number; entityName: string } | null {
	const biz = db
		.select({ id: businesses.id, name: businesses.name })
		.from(businesses)
		.where(eq(businesses.email, email))
		.get();
	if (biz) return { entityType: "business", entityId: biz.id, entityName: biz.name };

	// Check associations and gemeenten by matching domain or known emails
	// For now, store as unmatched — admin can manually associate
	return null;
}

import { notifyInboundEmail } from "@/lib/notifications";

// Auto-archive patterns: DMARC reports, spam, automated system emails
function isAutomatedEmail(from: string, subject: string): boolean {
	const lowerFrom = from.toLowerCase();
	const lowerSubject = subject.toLowerCase();

	// DMARC aggregate/forensic reports
	if (
		lowerFrom.includes("dmarc") ||
		lowerFrom.includes("postmaster") ||
		lowerSubject.includes("report domain:") ||
		lowerSubject.includes("dmarc") ||
		lowerSubject.includes("report-id:")
	) {
		return true;
	}

	// Common noreply/automated senders
	if (lowerFrom.startsWith("noreply") || lowerFrom.startsWith("no-reply")) {
		return true;
	}

	return false;
}

export async function POST(request: Request) {
	if (!WEBHOOK_SECRET) {
		return NextResponse.json({ error: "Webhook not configured" }, { status: 500 });
	}

	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(ip, 20, 60_000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel aanvragen. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	const rawBody = await request.text();
	const signature = request.headers.get("x-signature") ?? "";

	if (!verifySignature(rawBody, signature)) {
		return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
	}

	let payload: {
		from: string;
		to: string;
		subject: string;
		text: string;
		html?: string;
	};
	try {
		payload = JSON.parse(rawBody);
	} catch {
		return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
	}

	const now = Math.floor(Date.now() / 1000);

	// Silently discard DMARC reports and automated system emails — never store
	if (isAutomatedEmail(payload.from, payload.subject ?? "")) {
		return NextResponse.json({ success: true, filtered: "automated" });
	}

	const entity = findEntityByEmail(payload.from);

	sqlite
		.prepare(
			`INSERT INTO messages (entity_type, entity_id, direction, subject, body, html_body, sender_email, recipient_email, email_sent, read_at, created_at)
			 VALUES (?, ?, 'incoming', ?, ?, ?, ?, ?, 0, NULL, ?)`,
		)
		.run(
			entity?.entityType ?? "business",
			entity?.entityId ?? 0,
			payload.subject ?? "(geen onderwerp)",
			payload.text ?? "",
			payload.html ? sanitizeHtml(payload.html) : null,
			payload.from,
			payload.to ?? null,
			now,
		);

	{
		const lastId = sqlite.prepare("SELECT last_insert_rowid() as id").get() as { id: number };
		notifyInboundEmail({
			messageId: lastId.id,
			from: payload.from,
			to: payload.to,
			subject: payload.subject ?? "(geen onderwerp)",
			body: payload.text ?? "",
			entityName: entity?.entityName,
		}).catch(() => {});
	}

	return NextResponse.json({ success: true });
}
