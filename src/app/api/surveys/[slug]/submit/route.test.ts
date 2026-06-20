import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SITE_ORIGIN = "https://www.ondernemenindekempen.nl";

type Row = Record<string, unknown>;

// In-memory fake of the specific queries we use, indexed by SQL regex.
// Each test sets up the responses it needs by pushing onto `getResults` /
// `allResults`.
const state = {
	getResponses: new Map<RegExp, unknown>(),
	allResponses: new Map<RegExp, unknown[]>(),
	runs: [] as Array<{ sql: string; args: unknown[] }>,
	insertedAnswers: [] as unknown[][],
	nextInsertRowId: 100,
};

function matchGet(sql: string): unknown {
	for (const [re, val] of state.getResponses.entries()) {
		if (re.test(sql)) return val;
	}
	return undefined;
}

function matchAll(sql: string): unknown[] {
	for (const [re, val] of state.allResponses.entries()) {
		if (re.test(sql)) return val;
	}
	return [];
}

const sqliteStub = {
	prepare: (sql: string) => ({
		get: (..._args: unknown[]) => matchGet(sql),
		all: (..._args: unknown[]) => matchAll(sql),
		run: (...args: unknown[]) => {
			state.runs.push({ sql, args });
			if (/INSERT INTO survey_answers/i.test(sql)) {
				state.insertedAnswers.push(args);
			}
			if (/INSERT INTO survey_responses/i.test(sql)) {
				return { changes: 1, lastInsertRowid: state.nextInsertRowId };
			}
			return { changes: 1, lastInsertRowid: 0 };
		},
	}),
	transaction: (fn: (...args: unknown[]) => unknown) => {
		return (...args: unknown[]) => fn(...args);
	},
};

vi.mock("@/lib/db", () => ({ sqlite: sqliteStub, db: {} }));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 4 })),
}));
const mockHeaderGet = (n: string) =>
	n === "x-forwarded-for" ? "1.2.3.4" : n === "user-agent" ? "test-ua" : null;

vi.mock("next/headers", () => ({
	headers: vi.fn(async () => ({ get: mockHeaderGet })),
}));

function liveSurvey(id = 7): Row {
	return { id, status: "live" };
}

function singleChoiceQuestion(id: number, options: string[], required = false, position = 1): Row {
	return {
		id,
		position,
		question_type: "single_choice",
		required: required ? 1 : 0,
		options_json: JSON.stringify(options),
	};
}

function openTextQuestion(id: number, required = false, position = 2): Row {
	return {
		id,
		position,
		question_type: "open_text",
		required: required ? 1 : 0,
		options_json: null,
	};
}

function likertQuestion(id: number, min = 1, max = 5, required = false, position = 3): Row {
	return {
		id,
		position,
		question_type: "likert",
		required: required ? 1 : 0,
		options_json: JSON.stringify({ min, max }),
	};
}

function buildReq(body: unknown, origin = SITE_ORIGIN) {
	return new Request(`${SITE_ORIGIN}/api/surveys/v1-richting/submit`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify(body),
	});
}

describe("POST /api/surveys/[slug]/submit", () => {
	beforeEach(() => {
		state.getResponses.clear();
		state.allResponses.clear();
		state.runs = [];
		state.insertedAnswers = [];
		state.nextInsertRowId = 100;
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("rejects submissions when survey is not live (status=closed)", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, { id: 7, status: "closed" });
		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(buildReq({ answers: [] }), { params: Promise.resolve({ slug: "v1" }) });
		expect(res.status).toBe(409);
	});

	it("returns 404 when survey is missing", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, undefined);
		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(buildReq({ answers: [] }), { params: Promise.resolve({ slug: "x" }) });
		expect(res.status).toBe(404);
	});

	it("stores segments_json from first two questions into the response", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, liveSurvey(7));
		state.allResponses.set(/FROM survey_questions WHERE survey_id/i, [
			singleChoiceQuestion(1, ["ja", "nee"], false, 1),
		]);
		state.getResponses.set(/FROM survey_responses WHERE survey_id/i, undefined);

		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(
			buildReq({
				answers: [{ questionId: 1, value: 0 }],
				segments: {
					is_entrepreneur: true,
					is_in_region: true,
					is_on_site: false,
					is_claimed: true,
					is_association_member: false,
					// Extra unknown key should be dropped.
					some_random_key: "hacker",
				},
			}),
			{ params: Promise.resolve({ slug: "v1" }) },
		);
		expect(res.status).toBe(200);

		// Find the INSERT INTO survey_responses run and inspect its args.
		const respRun = state.runs.find((r) => /INSERT INTO survey_responses/i.test(r.sql));
		expect(respRun).toBeDefined();
		// segments_json is the 5th param (index 4)
		const segmentsJson = respRun?.args[4] as string;
		const parsed = JSON.parse(segmentsJson);
		expect(parsed.is_entrepreneur).toBe(true);
		expect(parsed.is_on_site).toBe(false);
		expect(parsed.is_claimed).toBe(true);
		expect(parsed.some_random_key).toBeUndefined();
	});

	it("rejects missing required question answers", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, liveSurvey(7));
		state.allResponses.set(/FROM survey_questions WHERE survey_id/i, [
			singleChoiceQuestion(1, ["a", "b"], true, 1),
			openTextQuestion(2, true, 2),
		]);
		state.getResponses.set(/FROM survey_responses WHERE survey_id/i, undefined);

		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(
			buildReq({ answers: [{ questionId: 1, value: 0 }] /* question 2 missing */ }),
			{ params: Promise.resolve({ slug: "v1" }) },
		);
		expect(res.status).toBe(400);
	});

	it("validates likert range", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, liveSurvey(7));
		state.allResponses.set(/FROM survey_questions WHERE survey_id/i, [
			likertQuestion(10, 1, 5, true, 1),
		]);
		state.getResponses.set(/FROM survey_responses WHERE survey_id/i, undefined);

		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(buildReq({ answers: [{ questionId: 10, value: 99 }] }), {
			params: Promise.resolve({ slug: "v1" }),
		});
		expect(res.status).toBe(400);
	});

	it("stores plaintext email only when explicitly provided", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, liveSurvey(7));
		state.allResponses.set(/FROM survey_questions WHERE survey_id/i, [
			singleChoiceQuestion(1, ["a", "b"], false, 1),
		]);
		state.getResponses.set(/FROM survey_responses WHERE survey_id/i, undefined);

		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		await POST(
			buildReq({
				answers: [{ questionId: 1, value: 0 }],
				email: "Me@Example.nl",
			}),
			{ params: Promise.resolve({ slug: "v1" }) },
		);
		const respRun = state.runs.find((r) => /INSERT INTO survey_responses/i.test(r.sql));
		// respondent_email is the 3rd param (index 2)
		expect(respRun?.args[2]).toBe("me@example.nl");
	});

	it("dedupes: second submission from same hash updates, doesn't double-insert", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, liveSurvey(7));
		state.allResponses.set(/FROM survey_questions WHERE survey_id/i, [
			singleChoiceQuestion(1, ["a", "b"], false, 1),
		]);
		// Simulate an existing response row for this hash.
		state.getResponses.set(/FROM survey_responses WHERE survey_id/i, { id: 55 });

		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(buildReq({ answers: [{ questionId: 1, value: 1 }] }), {
			params: Promise.resolve({ slug: "v1" }),
		});
		expect(res.status).toBe(200);

		// No INSERT INTO survey_responses should have run.
		const insertedResponse = state.runs.find((r) => /INSERT INTO survey_responses/i.test(r.sql));
		expect(insertedResponse).toBeUndefined();

		// Instead: UPDATE survey_responses + DELETE old survey_answers + INSERT new answers.
		const updateResponse = state.runs.find((r) => /UPDATE survey_responses/i.test(r.sql));
		const deleteOldAnswers = state.runs.find((r) =>
			/DELETE FROM survey_answers WHERE response_id/i.test(r.sql),
		);
		expect(updateResponse).toBeDefined();
		expect(deleteOldAnswers).toBeDefined();
	});

	it("honeypot silently succeeds without writing", async () => {
		state.getResponses.set(/FROM surveys WHERE slug/i, liveSurvey(7));
		const { POST } = await import("@/app/api/surveys/[slug]/submit/route");
		const res = await POST(buildReq({ honeypot: "bot", answers: [] }), {
			params: Promise.resolve({ slug: "v1" }),
		});
		expect(res.status).toBe(200);
		// No survey_responses insert/update.
		const writes = state.runs.filter((r) => /survey_(responses|answers)/i.test(r.sql));
		expect(writes.length).toBe(0);
	});
});
