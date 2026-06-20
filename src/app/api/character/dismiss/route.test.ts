import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SITE_ORIGIN = "https://www.ondernemenindekempen.nl";

const state = {
	getResult: undefined as unknown,
	runs: [] as Array<{ sql: string; args: unknown[] }>,
	cookies: new Map<string, string>(),
};

const sqliteStub = {
	prepare: (sql: string) => ({
		get: (..._args: unknown[]) => state.getResult,
		all: () => [],
		run: (...args: unknown[]) => {
			state.runs.push({ sql, args });
			return { changes: 1, lastInsertRowid: 1 };
		},
	}),
	transaction: (fn: (...args: unknown[]) => unknown) => {
		return (...args: unknown[]) => fn(...args);
	},
};

vi.mock("@/lib/db", () => ({ sqlite: sqliteStub, db: {} }));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 59 })),
}));
const mockHeaderGet = (n: string) =>
	n === "x-forwarded-for" ? "127.0.0.1" : n === "user-agent" ? "test-ua" : null;

vi.mock("next/headers", () => ({
	headers: vi.fn(async () => ({ get: mockHeaderGet })),
	cookies: vi.fn(async () => ({
		get: (k: string) => {
			const v = state.cookies.get(k);
			return v ? { value: v } : undefined;
		},
		set: (k: string, v: string) => {
			state.cookies.set(k, v);
		},
		delete: (k: string) => {
			state.cookies.delete(k);
		},
	})),
}));

function buildReq(body: unknown | undefined, origin = SITE_ORIGIN) {
	return new Request(`${SITE_ORIGIN}/api/character/dismiss`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
}

describe("POST /api/character/dismiss", () => {
	beforeEach(() => {
		state.getResult = undefined;
		state.runs = [];
		state.cookies.clear();
		vi.clearAllMocks();
		vi.resetModules();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("rejects bad origin", async () => {
		const { POST } = await import("@/app/api/character/dismiss/route");
		const res = await POST(buildReq({}, "https://evil.example"));
		expect(res.status).toBe(403);
	});

	it("creates a cookie on first dismiss", async () => {
		const { POST } = await import("@/app/api/character/dismiss/route");
		const res = await POST(buildReq({ path: "/bedrijvengids" }));
		expect(res.status).toBe(200);
		const cookieVal = state.cookies.get("oidk_char");
		expect(cookieVal).toMatch(/^[a-f0-9]{32}$/);
	});

	it("inserts a sitewide dismissal when path is omitted", async () => {
		const { POST } = await import("@/app/api/character/dismiss/route");
		// No existing sitewide dismissal yet.
		state.getResult = undefined;
		await POST(buildReq({}));
		const insertRun = state.runs.find((r) => /INSERT INTO character_dismissals/i.test(r.sql));
		expect(insertRun).toBeDefined();
		// Must be sitewide (page_path NULL) so the SQL doesn't include the path arg.
		expect(insertRun?.sql).toMatch(/page_path,\s*dismissed_at/i);
		// args = [visitorHash, now] for sitewide
		expect(insertRun?.args.length).toBe(2);
	});

	it("skips sitewide insert when one already exists (idempotent)", async () => {
		state.getResult = { id: 42 };
		const { POST } = await import("@/app/api/character/dismiss/route");
		await POST(buildReq({}));
		const insertRun = state.runs.find((r) => /INSERT INTO character_dismissals/i.test(r.sql));
		expect(insertRun).toBeUndefined();
	});

	it("uses INSERT OR IGNORE for path-specific dismissals", async () => {
		const { POST } = await import("@/app/api/character/dismiss/route");
		await POST(buildReq({ path: "/bedrijvengids" }));
		const insertRun = state.runs.find((r) =>
			/INSERT OR IGNORE INTO character_dismissals/i.test(r.sql),
		);
		expect(insertRun).toBeDefined();
	});

	it("rejects path > 500 chars", async () => {
		const { POST } = await import("@/app/api/character/dismiss/route");
		const tooLong = `/${"a".repeat(600)}`;
		const res = await POST(buildReq({ path: tooLong }));
		expect(res.status).toBe(400);
	});

	it("respects rate limit", async () => {
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValueOnce({ success: false, remaining: 0 } as never);
		const { POST } = await import("@/app/api/character/dismiss/route");
		const res = await POST(buildReq({}));
		expect(res.status).toBe(429);
	});
});
