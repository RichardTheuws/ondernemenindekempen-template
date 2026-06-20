import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

interface QuestionRow {
	id: number;
	survey_id: number;
	position: number;
	question_type: string;
	question_text: string;
	required: number;
	options_json: string | null;
	help_text: string | null;
}

interface SurveyRow {
	id: number;
	slug: string;
	title: string;
	description: string;
	status: string;
	starts_at: number | null;
	ends_at: number | null;
}

/**
 * GET /api/surveys/[slug]
 *
 * Returns a live (or closed-but-visible) survey with its ordered questions.
 * Draft surveys are hidden from the public — admin should use the admin
 * listing for previewing.
 *
 * Response:
 *   {
 *     survey: { id, slug, title, description, status, startsAt, endsAt },
 *     questions: Array<{ id, position, type, text, required, options?, helpText? }>
 *   }
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
	const { slug } = await params;

	if (!slug || typeof slug !== "string" || slug.length > 100) {
		return NextResponse.json({ error: "Ongeldige slug" }, { status: 400 });
	}

	const survey = sqlite
		.prepare(
			`SELECT id, slug, title, description, status, starts_at, ends_at
			 FROM surveys WHERE slug = ?`,
		)
		.get(slug) as SurveyRow | undefined;

	if (!survey) {
		return NextResponse.json({ error: "Survey niet gevonden" }, { status: 404 });
	}

	// Hide drafts from the public; admins get them via /api/admin/surveys.
	if (survey.status === "draft") {
		return NextResponse.json({ error: "Survey niet gevonden" }, { status: 404 });
	}

	const questions = sqlite
		.prepare(
			`SELECT id, survey_id, position, question_type, question_text, required, options_json, help_text
			 FROM survey_questions WHERE survey_id = ?
			 ORDER BY position ASC`,
		)
		.all(survey.id) as QuestionRow[];

	return NextResponse.json({
		survey: {
			id: survey.id,
			slug: survey.slug,
			title: survey.title,
			description: survey.description,
			status: survey.status,
			startsAt: survey.starts_at,
			endsAt: survey.ends_at,
		},
		questions: questions.map((q) => ({
			id: q.id,
			position: q.position,
			type: q.question_type,
			text: q.question_text,
			required: q.required === 1,
			options: q.options_json ? JSON.parse(q.options_json) : null,
			helpText: q.help_text,
		})),
	});
}
