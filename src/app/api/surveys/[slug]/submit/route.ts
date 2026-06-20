import { sqlite } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { extractIp, isValidEmail, makeVoterHash } from "@/lib/survey-hash";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

// Segment keys we extract from the first two questions (see docstring below).
const SEGMENT_KEYS = [
	"is_entrepreneur",
	"is_in_region",
	"is_on_site",
	"is_claimed",
	"is_association_member",
] as const;

interface QuestionRow {
	id: number;
	position: number;
	question_type: string;
	required: number;
	options_json: string | null;
}

/**
 * POST /api/surveys/[slug]/submit
 *
 * Body:
 *   {
 *     answers: Array<{
 *       questionId: number,
 *       text?: string,           // for open_text, email
 *       value?: number,          // for single_choice (option index) or likert (scale value)
 *       options?: number[]       // for multi_choice (indexes) or ranking (ordered indexes)
 *     }>,
 *     email?: string,            // plaintext, stored ONLY when user opted in
 *     segments?: Partial<Record<SegmentKey, boolean|string|number>>
 *   }
 *
 * Dedupes on (survey_id, respondent_hash) — second submission from same
 * device silently updates the existing response row.
 *
 * Rate limit: 5 submissions per hour per respondent hash.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const { slug } = await params;
	if (!slug || typeof slug !== "string" || slug.length > 100) {
		return NextResponse.json({ error: "Ongeldige slug" }, { status: 400 });
	}

	const headerList = await headers();
	const ip = extractIp(headerList);
	const ua = headerList.get("user-agent") ?? "";
	const respondentHash = makeVoterHash(ip, ua);

	const { success } = rateLimit(`survey-submit:${respondentHash}`, 5, 60 * 60 * 1000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel inzendingen. Probeer het over een uur opnieuw." },
			{ status: 429 },
		);
	}

	let body: {
		answers?: unknown;
		email?: unknown;
		segments?: unknown;
		honeypot?: unknown;
	};
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldige JSON" }, { status: 400 });
	}

	// Honeypot — silently accept without writing.
	if (body.honeypot) {
		return NextResponse.json({ success: true });
	}

	const survey = sqlite.prepare("SELECT id, status FROM surveys WHERE slug = ?").get(slug) as
		| { id: number; status: string }
		| undefined;

	if (!survey) {
		return NextResponse.json({ error: "Survey niet gevonden" }, { status: 404 });
	}
	if (survey.status !== "live") {
		return NextResponse.json(
			{ error: "Deze survey accepteert geen inzendingen meer" },
			{ status: 409 },
		);
	}

	const questions = sqlite
		.prepare(
			`SELECT id, position, question_type, required, options_json
			 FROM survey_questions WHERE survey_id = ?
			 ORDER BY position ASC`,
		)
		.all(survey.id) as QuestionRow[];

	if (questions.length === 0) {
		return NextResponse.json({ error: "Survey heeft geen vragen" }, { status: 409 });
	}

	if (!Array.isArray(body.answers)) {
		return NextResponse.json({ error: "answers moet een array zijn" }, { status: 400 });
	}

	const questionsById = new Map(questions.map((q) => [q.id, q] as const));

	// Validate every answer against its question definition.
	type NormalisedAnswer = {
		questionId: number;
		answerText: string | null;
		answerValue: number | null;
		answerOptionsJson: string | null;
	};
	const normalised: NormalisedAnswer[] = [];

	for (const raw of body.answers as Array<Record<string, unknown>>) {
		if (!raw || typeof raw !== "object") {
			return NextResponse.json({ error: "Ongeldig antwoord" }, { status: 400 });
		}
		const qId = Number(raw.questionId);
		const q = questionsById.get(qId);
		if (!q) {
			return NextResponse.json({ error: `Onbekende questionId ${qId}` }, { status: 400 });
		}

		const validated = validateAnswer(q, raw);
		if ("error" in validated) {
			return NextResponse.json({ error: validated.error }, { status: 400 });
		}

		normalised.push({
			questionId: q.id,
			answerText: validated.answerText,
			answerValue: validated.answerValue,
			answerOptionsJson: validated.answerOptionsJson,
		});
	}

	// Check required questions were answered.
	const answeredIds = new Set(normalised.map((a) => a.questionId));
	for (const q of questions) {
		if (q.required === 1 && !answeredIds.has(q.id)) {
			return NextResponse.json(
				{ error: `Verplichte vraag (${q.id}) niet beantwoord` },
				{ status: 400 },
			);
		}
	}

	// Email is optional and ONLY stored at explicit user opt-in.
	let respondentEmail: string | null = null;
	if (typeof body.email === "string" && body.email.trim().length > 0) {
		const trimmed = body.email.trim();
		if (!isValidEmail(trimmed)) {
			return NextResponse.json({ error: "Ongeldig e-mailadres" }, { status: 400 });
		}
		respondentEmail = trimmed.toLowerCase();
	}

	// Extract segment flags (anything beyond our known keys is silently dropped).
	const segmentsInput =
		body.segments && typeof body.segments === "object"
			? (body.segments as Record<string, unknown>)
			: {};
	const segments: Record<string, unknown> = {};
	for (const key of SEGMENT_KEYS) {
		if (key in segmentsInput) segments[key] = segmentsInput[key];
	}

	const userAgent = ua.slice(0, 100);
	const now = Math.floor(Date.now() / 1000);

	// Dedup on (survey_id, respondent_hash) — overwrite if same device resubmits.
	const tx = sqlite.transaction(() => {
		const existing = sqlite
			.prepare("SELECT id FROM survey_responses WHERE survey_id = ? AND respondent_hash = ?")
			.get(survey.id, respondentHash) as { id: number } | undefined;

		let responseId: number;
		if (existing) {
			sqlite
				.prepare(
					`UPDATE survey_responses SET
					   respondent_email = ?,
					   user_agent_snippet = ?,
					   segments_json = ?,
					   completed_at = ?
					 WHERE id = ?`,
				)
				.run(respondentEmail, userAgent, JSON.stringify(segments), now, existing.id);
			// Wipe old answers so the replay is clean.
			sqlite.prepare("DELETE FROM survey_answers WHERE response_id = ?").run(existing.id);
			responseId = existing.id;
		} else {
			const inserted = sqlite
				.prepare(
					`INSERT INTO survey_responses
					   (survey_id, respondent_hash, respondent_email, user_agent_snippet,
					    segments_json, started_at, completed_at, created_at)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.run(
					survey.id,
					respondentHash,
					respondentEmail,
					userAgent,
					JSON.stringify(segments),
					now,
					now,
					now,
				);
			responseId = Number(inserted.lastInsertRowid);
		}

		const insertAnswer = sqlite.prepare(
			`INSERT INTO survey_answers
			   (response_id, question_id, answer_text, answer_value, answer_options_json)
			 VALUES (?, ?, ?, ?, ?)`,
		);

		for (const a of normalised) {
			insertAnswer.run(responseId, a.questionId, a.answerText, a.answerValue, a.answerOptionsJson);
		}

		return responseId;
	});

	const responseId = tx();

	return NextResponse.json({ success: true, responseId });
}

type ValidatedAnswer =
	| { answerText: string | null; answerValue: number | null; answerOptionsJson: string | null }
	| { error: string };

/**
 * Validate a single answer against its question definition.
 * Returns either the normalised storage values or a user-facing error string.
 */
function validateAnswer(q: QuestionRow, raw: Record<string, unknown>): ValidatedAnswer {
	const options = q.options_json ? (JSON.parse(q.options_json) as unknown) : null;

	switch (q.question_type) {
		case "open_text": {
			const text = typeof raw.text === "string" ? raw.text.trim() : "";
			if (text.length === 0) {
				return q.required === 1
					? { error: `Open-tekst vraag ${q.id} is leeg` }
					: { answerText: null, answerValue: null, answerOptionsJson: null };
			}
			if (text.length > 5000) return { error: `Open-tekst vraag ${q.id} is te lang (max 5000)` };
			return { answerText: text, answerValue: null, answerOptionsJson: null };
		}

		case "email": {
			const text = typeof raw.text === "string" ? raw.text.trim() : "";
			if (text.length === 0) {
				return q.required === 1
					? { error: `E-mailvraag ${q.id} is leeg` }
					: { answerText: null, answerValue: null, answerOptionsJson: null };
			}
			if (!isValidEmail(text)) return { error: `Ongeldig e-mailadres voor vraag ${q.id}` };
			return { answerText: text.toLowerCase(), answerValue: null, answerOptionsJson: null };
		}

		case "single_choice": {
			if (!Array.isArray(options)) return { error: `Vraag ${q.id} heeft geen options` };
			const value = Number(raw.value);
			if (!Number.isInteger(value) || value < 0 || value >= options.length) {
				return { error: `Ongeldige keuze voor vraag ${q.id}` };
			}
			return { answerText: null, answerValue: value, answerOptionsJson: null };
		}

		case "likert": {
			const opts = (options ?? {}) as { min?: unknown; max?: unknown };
			const min = Number(opts.min ?? 1);
			const max = Number(opts.max ?? 5);
			const value = Number(raw.value);
			if (!Number.isInteger(value) || value < min || value > max) {
				return { error: `Likert-waarde voor vraag ${q.id} moet tussen ${min} en ${max} liggen` };
			}
			return { answerText: null, answerValue: value, answerOptionsJson: null };
		}

		case "multi_choice": {
			if (!Array.isArray(options)) return { error: `Vraag ${q.id} heeft geen options` };
			const chosen = Array.isArray(raw.options) ? (raw.options as unknown[]) : [];
			if (chosen.length === 0 && q.required === 1) {
				return { error: `Multi-choice vraag ${q.id} is verplicht` };
			}
			const indexes: number[] = [];
			for (const v of chosen) {
				const n = Number(v);
				if (!Number.isInteger(n) || n < 0 || n >= options.length) {
					return { error: `Ongeldige keuze-index voor vraag ${q.id}` };
				}
				if (!indexes.includes(n)) indexes.push(n);
			}
			return {
				answerText: null,
				answerValue: null,
				answerOptionsJson: JSON.stringify(indexes),
			};
		}

		case "ranking": {
			if (!Array.isArray(options)) return { error: `Vraag ${q.id} heeft geen options` };
			const chosen = Array.isArray(raw.options) ? (raw.options as unknown[]) : [];
			if (chosen.length === 0 && q.required === 1) {
				return { error: `Ranking-vraag ${q.id} is verplicht` };
			}
			const indexes: number[] = [];
			for (const v of chosen) {
				const n = Number(v);
				if (!Number.isInteger(n) || n < 0 || n >= options.length) {
					return { error: `Ongeldige rank-index voor vraag ${q.id}` };
				}
				if (indexes.includes(n)) {
					return { error: `Dubbele rank-index voor vraag ${q.id}` };
				}
				indexes.push(n);
			}
			return {
				answerText: null,
				answerValue: null,
				answerOptionsJson: JSON.stringify(indexes),
			};
		}

		default:
			return { error: `Onbekend vraagtype ${q.question_type}` };
	}
}
