import { sqlite } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { extractIp, isValidEmail } from "@/lib/survey-hash";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

/**
 * POST /api/survey/delete-me
 *
 * AVG / GDPR "right to be forgotten" for survey respondents.
 *
 * Body: { email: string }
 *
 * We ONLY store plaintext email when a respondent explicitly opted in for
 * "stuur mij de resultaten" — so matching on email is the only way to let
 * them revoke that consent post-hoc. Deletes:
 *   - all survey_responses rows where respondent_email = ? (case-insensitive)
 *   - cascades to survey_answers via FK ON DELETE CASCADE
 *
 * Rate limit: 3/hour per IP (low; this is a destructive write keyed by a
 * user-supplied string, and real users won't hit it often).
 */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headerList = await headers();
	const ip = extractIp(headerList);

	const { success } = rateLimit(`survey-delete-me:${ip}`, 3, 60 * 60 * 1000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel verzoeken. Probeer het over een uur opnieuw." },
			{ status: 429 },
		);
	}

	let body: { email?: unknown };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldige JSON" }, { status: 400 });
	}

	if (typeof body.email !== "string" || !isValidEmail(body.email.trim())) {
		return NextResponse.json({ error: "Ongeldig e-mailadres" }, { status: 400 });
	}
	const email = body.email.trim().toLowerCase();

	// FK ON DELETE CASCADE handles survey_answers, provided pragma is enabled
	// (it IS, see src/lib/db/index.ts).
	const result = sqlite
		.prepare("DELETE FROM survey_responses WHERE LOWER(respondent_email) = ?")
		.run(email);

	return NextResponse.json({ success: true, deleted: result.changes });
}
