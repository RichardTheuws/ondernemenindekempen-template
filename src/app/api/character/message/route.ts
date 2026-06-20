import { readCharacterCookie } from "@/lib/character";
import { sqlite } from "@/lib/db";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

/**
 * GET /api/character/message?path=/some/page
 *
 * Returns whether the character should be shown on this path for the current
 * visitor, based on their dismissal history. The actual MESSAGE CONTENT
 * (copy, CTA) is chosen by the UI agent from static maps — this endpoint
 * only returns the visibility flag + echoed path, so the UI can avoid
 * rendering the widget when the user dismissed it.
 *
 * Response:
 *   { show: boolean, path: string, dismissedSitewide: boolean }
 *
 * No database row is created for first-time visitors; cookies are only
 * set when the user clicks dismiss (see POST /api/character/dismiss).
 */
export async function GET(request: Request) {
	const { searchParams } = new URL(request.url);
	const path = searchParams.get("path") ?? "/";

	if (path.length > 500) {
		return NextResponse.json({ error: "Pad te lang" }, { status: 400 });
	}

	const cookieStore = await cookies();
	const visitorHash = readCharacterCookie(cookieStore);

	if (!visitorHash) {
		// No cookie yet = definitely not dismissed. Show it.
		return NextResponse.json({ show: true, path, dismissedSitewide: false });
	}

	// Check for dismissals: either sitewide (page_path IS NULL) or for this path.
	const row = sqlite
		.prepare(
			`SELECT page_path FROM character_dismissals
			 WHERE visitor_hash = ? AND (page_path IS NULL OR page_path = ?)
			 LIMIT 1`,
		)
		.get(visitorHash, path) as { page_path: string | null } | undefined;

	if (!row) {
		return NextResponse.json({ show: true, path, dismissedSitewide: false });
	}

	return NextResponse.json({
		show: false,
		path,
		dismissedSitewide: row.page_path === null,
	});
}
