import { getOrCreateCharacterCookie } from "@/lib/character";
import { sqlite } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { extractIp } from "@/lib/survey-hash";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";

/**
 * POST /api/character/dismiss
 *
 * Body: { path?: string }
 *   - omit `path` (or pass null) to dismiss sitewide
 *   - pass a specific path (e.g. "/bedrijvengids") to only hide on that page
 *
 * Sets the character cookie on first call so subsequent GET /api/character/message
 * checks can match. Idempotent: re-dismissing the same path is a no-op thanks
 * to the unique index on (visitor_hash, page_path).
 *
 * Rate limit: 60/hour per IP to stop a dismissal spam that fills the table.
 */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headerList = await headers();
	const ip = extractIp(headerList);

	const { success } = rateLimit(`char-dismiss:${ip}`, 60, 60 * 60 * 1000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel verzoeken. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	let body: { path?: unknown };
	try {
		body = await request.json().catch(() => ({}) as { path?: unknown });
	} catch {
		body = {};
	}

	let path: string | null = null;
	if (typeof body.path === "string" && body.path.trim().length > 0) {
		const trimmed = body.path.trim();
		if (trimmed.length > 500) {
			return NextResponse.json({ error: "Pad te lang" }, { status: 400 });
		}
		path = trimmed;
	}

	const cookieStore = await cookies();
	const { hash } = await getOrCreateCharacterCookie(cookieStore);

	const now = Math.floor(Date.now() / 1000);

	// Dismissing sitewide (path=null) with a NULL unique-index column works in
	// SQLite because NULLs are considered distinct — so we check-then-insert.
	// For specific paths, the unique index does the deduplication for us.
	if (path === null) {
		const existing = sqlite
			.prepare("SELECT id FROM character_dismissals WHERE visitor_hash = ? AND page_path IS NULL")
			.get(hash) as { id: number } | undefined;
		if (!existing) {
			sqlite
				.prepare(
					`INSERT INTO character_dismissals (visitor_hash, page_path, dismissed_at)
					 VALUES (?, NULL, ?)`,
				)
				.run(hash, now);
		}
	} else {
		sqlite
			.prepare(
				`INSERT OR IGNORE INTO character_dismissals (visitor_hash, page_path, dismissed_at)
				 VALUES (?, ?, ?)`,
			)
			.run(hash, path, now);
	}

	return NextResponse.json({ success: true, dismissedPath: path });
}
