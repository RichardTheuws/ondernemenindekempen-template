import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

interface QuestionRow {
	id: number;
	position: number;
	question_type: string;
	question_text: string;
	options_json: string | null;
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

/**
 * GET /api/admin/surveys/[slug]/responses?limit=100
 *
 * Returns a structured view of responses with:
 *   - per-question aggregation (counts for choice types, means for likert,
 *     latest open-text answers)
 *   - per-segment breakdown of completed responses (who answered — entrepreneurs
 *     vs visitors vs members etc.)
 *   - raw response rows (capped by limit, default 100, max 1000) so admins
 *     can skim individual submissions.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	const { slug } = await params;
	const survey = sqlite
		.prepare("SELECT id, slug, title, status FROM surveys WHERE slug = ?")
		.get(slug) as { id: number; slug: string; title: string; status: string } | undefined;
	if (!survey) return NextResponse.json({ error: "Survey niet gevonden" }, { status: 404 });

	const { searchParams } = new URL(request.url);
	const rawLimit = Number(searchParams.get("limit") ?? "100");
	const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 1000) : 100;

	const questions = sqlite
		.prepare(
			`SELECT id, position, question_type, question_text, options_json
			 FROM survey_questions WHERE survey_id = ? ORDER BY position ASC`,
		)
		.all(survey.id) as QuestionRow[];

	const answers = sqlite
		.prepare(
			`SELECT a.response_id, a.question_id, a.answer_text, a.answer_value, a.answer_options_json
			 FROM survey_answers a
			 INNER JOIN survey_responses r ON r.id = a.response_id
			 WHERE r.survey_id = ? AND r.completed_at IS NOT NULL`,
		)
		.all(survey.id) as AnswerRow[];

	const responses = sqlite
		.prepare(
			`SELECT id, respondent_email, segments_json, completed_at, created_at
			 FROM survey_responses
			 WHERE survey_id = ?
			 ORDER BY created_at DESC
			 LIMIT ?`,
		)
		.all(survey.id, limit) as ResponseRow[];

	// --- Aggregation per question ---
	const aggregates = questions.map((q) => {
		const qAnswers = answers.filter((a) => a.question_id === q.id);
		const options = q.options_json ? (JSON.parse(q.options_json) as unknown) : null;

		if (q.question_type === "single_choice" || q.question_type === "multi_choice") {
			const labels = Array.isArray(options) ? (options as string[]) : [];
			const counts = new Array(labels.length).fill(0) as number[];
			for (const a of qAnswers) {
				if (q.question_type === "single_choice" && a.answer_value !== null) {
					if (a.answer_value >= 0 && a.answer_value < counts.length) {
						counts[a.answer_value]++;
					}
				}
				if (q.question_type === "multi_choice" && a.answer_options_json) {
					const picked = JSON.parse(a.answer_options_json) as number[];
					for (const idx of picked) {
						if (idx >= 0 && idx < counts.length) counts[idx]++;
					}
				}
			}
			return {
				questionId: q.id,
				type: q.question_type,
				text: q.question_text,
				options: labels.map((label, idx) => ({ label, count: counts[idx] })),
				totalAnswers: qAnswers.length,
			};
		}

		if (q.question_type === "likert") {
			const values = qAnswers.map((a) => a.answer_value).filter((v): v is number => v !== null);
			const mean = values.length > 0 ? values.reduce((s, v) => s + v, 0) / values.length : null;
			return {
				questionId: q.id,
				type: q.question_type,
				text: q.question_text,
				mean: mean !== null ? Math.round(mean * 100) / 100 : null,
				count: values.length,
			};
		}

		if (q.question_type === "ranking") {
			const labels = Array.isArray(options) ? (options as string[]) : [];
			// Average rank (lower = higher preference)
			const totals = new Array(labels.length).fill(0) as number[];
			const picked = new Array(labels.length).fill(0) as number[];
			for (const a of qAnswers) {
				if (!a.answer_options_json) continue;
				const ranking = JSON.parse(a.answer_options_json) as number[];
				ranking.forEach((optIdx, pos) => {
					if (optIdx >= 0 && optIdx < labels.length) {
						totals[optIdx] += pos + 1;
						picked[optIdx]++;
					}
				});
			}
			return {
				questionId: q.id,
				type: q.question_type,
				text: q.question_text,
				options: labels.map((label, idx) => ({
					label,
					averageRank: picked[idx] > 0 ? Math.round((totals[idx] / picked[idx]) * 100) / 100 : null,
					picked: picked[idx],
				})),
				totalAnswers: qAnswers.length,
			};
		}

		// open_text / email — return latest 50 non-empty answers.
		const texts = qAnswers
			.map((a) => a.answer_text)
			.filter((t): t is string => t !== null && t.length > 0)
			.slice(0, 50);
		return {
			questionId: q.id,
			type: q.question_type,
			text: q.question_text,
			answers: texts,
			totalAnswers: qAnswers.length,
		};
	});

	// --- Segment breakdown ---
	const segmentCounts: Record<string, Record<string, number>> = {};
	for (const r of responses) {
		if (!r.segments_json || !r.completed_at) continue;
		const segs = JSON.parse(r.segments_json) as Record<string, unknown>;
		for (const [k, v] of Object.entries(segs)) {
			if (!segmentCounts[k]) segmentCounts[k] = {};
			const key = String(v);
			segmentCounts[k][key] = (segmentCounts[k][key] ?? 0) + 1;
		}
	}

	return NextResponse.json({
		survey,
		totalResponses: responses.length,
		completedResponses: responses.filter((r) => r.completed_at !== null).length,
		aggregates,
		segments: segmentCounts,
		recent: responses.map((r) => ({
			id: r.id,
			email: r.respondent_email,
			segments: r.segments_json ? JSON.parse(r.segments_json) : null,
			completedAt: r.completed_at,
			createdAt: r.created_at,
		})),
	});
}
