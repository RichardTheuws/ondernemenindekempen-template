import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

interface QuestionRow {
	id: number;
	position: number;
	question_type: string;
	question_text: string;
}

interface AnswerRow {
	response_id: number;
	question_id: number;
	answer_text: string | null;
	answer_value: number | null;
	answer_options_json: string | null;
}

interface ResponseRow {
	id: number;
	respondent_email: string | null;
	segments_json: string | null;
	completed_at: number | null;
	created_at: number;
}

function escapeCsvField(value: unknown): string {
	const str = String(value ?? "");
	// Excel CSV injection guard: prefix formulas/command chars with a literal quote.
	if (/^[=+\-@\t\r]/.test(str)) return `"'${str.replace(/"/g, '""')}"`;
	if (str.includes(",") || str.includes('"') || str.includes("\n"))
		return `"${str.replace(/"/g, '""')}"`;
	return str;
}

/**
 * GET /api/admin/surveys/[slug]/export
 *
 * CSV export: one row per completed response, one column per question plus
 * metadata columns (id, email, segments_json, completed_at). Ranking and
 * multi-choice answers are joined with "|".
 *
 * MIME: text/csv; Content-Disposition: attachment.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	const { slug } = await params;
	const survey = sqlite.prepare("SELECT id, slug, title FROM surveys WHERE slug = ?").get(slug) as
		| { id: number; slug: string; title: string }
		| undefined;
	if (!survey) return NextResponse.json({ error: "Survey niet gevonden" }, { status: 404 });

	const questions = sqlite
		.prepare(
			`SELECT id, position, question_type, question_text
			 FROM survey_questions WHERE survey_id = ? ORDER BY position ASC`,
		)
		.all(survey.id) as QuestionRow[];

	const responses = sqlite
		.prepare(
			`SELECT id, respondent_email, segments_json, completed_at, created_at
			 FROM survey_responses WHERE survey_id = ? AND completed_at IS NOT NULL
			 ORDER BY created_at ASC`,
		)
		.all(survey.id) as ResponseRow[];

	const answers = sqlite
		.prepare(
			`SELECT a.response_id, a.question_id, a.answer_text, a.answer_value, a.answer_options_json
			 FROM survey_answers a
			 INNER JOIN survey_responses r ON r.id = a.response_id
			 WHERE r.survey_id = ? AND r.completed_at IS NOT NULL`,
		)
		.all(survey.id) as AnswerRow[];

	// Index answers by response_id → question_id
	const answerMap = new Map<number, Map<number, AnswerRow>>();
	for (const a of answers) {
		if (!answerMap.has(a.response_id)) answerMap.set(a.response_id, new Map());
		const byQ = answerMap.get(a.response_id);
		if (byQ) byQ.set(a.question_id, a);
	}

	const header = [
		"response_id",
		"email",
		"segments",
		"completed_at",
		...questions.map((q) => `q${q.position}_${q.question_type}`),
	];
	const lines: string[] = [header.join(",")];

	for (const r of responses) {
		const row: string[] = [
			String(r.id),
			escapeCsvField(r.respondent_email),
			escapeCsvField(r.segments_json ?? ""),
			r.completed_at ? new Date(r.completed_at * 1000).toISOString() : "",
		];
		const aById = answerMap.get(r.id) ?? new Map<number, AnswerRow>();
		for (const q of questions) {
			const a = aById.get(q.id);
			if (!a) {
				row.push("");
				continue;
			}
			let cell = "";
			if (a.answer_text !== null) cell = a.answer_text;
			else if (a.answer_value !== null) cell = String(a.answer_value);
			else if (a.answer_options_json !== null) {
				try {
					const arr = JSON.parse(a.answer_options_json) as number[];
					cell = arr.join("|");
				} catch {
					cell = a.answer_options_json;
				}
			}
			row.push(escapeCsvField(cell));
		}
		lines.push(row.join(","));
	}

	return new NextResponse(lines.join("\n"), {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="survey-${survey.slug}-${Date.now()}.csv"`,
		},
	});
}
