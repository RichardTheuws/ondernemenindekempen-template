import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

/**
 * GET /api/admin/surveys
 *
 * Lists all surveys (incl. draft) with response counts for the admin dashboard.
 */
export async function GET() {
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	const rows = sqlite
		.prepare(
			`SELECT s.id, s.slug, s.title, s.description, s.status, s.starts_at, s.ends_at,
			        s.created_at, s.updated_at,
			        (SELECT COUNT(*) FROM survey_responses r WHERE r.survey_id = s.id) as total_responses,
			        (SELECT COUNT(*) FROM survey_responses r WHERE r.survey_id = s.id AND r.completed_at IS NOT NULL) as completed_responses,
			        (SELECT COUNT(*) FROM survey_questions q WHERE q.survey_id = s.id) as question_count
			 FROM surveys s
			 ORDER BY s.created_at DESC`,
		)
		.all();

	return NextResponse.json({ surveys: rows });
}
