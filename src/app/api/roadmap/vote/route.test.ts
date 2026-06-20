import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SITE_ORIGIN = "https://www.ondernemenindekempen.nl";

// --- Mock infrastructure ---
// We build a tiny stub of the sqlite driver that records INSERT/UPDATE/SELECT
// calls so we can assert on the dedup + count-bump logic without spinning up
// a real DB. Each `prepare(...)` returns a callable with .run/.get/.all.

type SqlStub = {
	sqls: string[];
	runs: Array<{
		sql: string;
		args: unknown[];
		result: { changes: number; lastInsertRowid: number };
	}>;
	getResult: unknown;
	insertChanges: number;
	storedVoteCount: number;
};

const stub: SqlStub = {
	sqls: [],
	runs: [],
	getResult: undefined,
	insertChanges: 1,
	storedVoteCount: 0,
};

function makePrepared(sql: string) {
	stub.sqls.push(sql);
	return {
		run: (...args: unknown[]) => {
			// Different run semantics per SQL pattern:
			if (/INSERT OR IGNORE INTO roadmap_votes/i.test(sql)) {
				const result = { changes: stub.insertChanges, lastInsertRowid: 999 };
				stub.runs.push({ sql, args, result });
				if (stub.insertChanges > 0) stub.storedVoteCount += 1;
				return result;
			}
			if (/UPDATE roadmap_items/i.test(sql)) {
				const result = { changes: 1, lastInsertRowid: 0 };
				stub.runs.push({ sql, args, result });
				return result;
			}
			const result = { changes: 0, lastInsertRowid: 0 };
			stub.runs.push({ sql, args, result });
			return result;
		},
		get: (..._args: unknown[]) => {
			if (/SELECT vote_count_cached/i.test(sql)) {
				return { vote_count_cached: stub.storedVoteCount };
			}
			return stub.getResult;
		},
		all: () => [],
	};
}

const sqliteStub = {
	prepare: (sql: string) => makePrepared(sql),
	transaction: (fn: (...args: unknown[]) => unknown) => {
		return (...args: unknown[]) => fn(...args);
	},
};

vi.mock("@/lib/db", () => ({
	sqlite: sqliteStub,
	db: {},
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 29 })),
}));
const mockHeaderGet = (name: string) => {
	if (name === "x-forwarded-for") return "203.0.113.1";
	if (name === "user-agent") return "vitest-agent";
	return null;
};

vi.mock("next/headers", () => ({
	headers: vi.fn(async () => ({ get: mockHeaderGet })),
}));

describe("POST /api/roadmap/vote", () => {
	beforeEach(() => {
		stub.sqls = [];
		stub.runs = [];
		stub.getResult = undefined;
		stub.insertChanges = 1;
		stub.storedVoteCount = 0;
		vi.clearAllMocks();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	function buildRequest(body: unknown) {
		return new Request(`${SITE_ORIGIN}/api/roadmap/vote`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				origin: SITE_ORIGIN,
			},
			body: JSON.stringify(body),
		});
	}

	it("rejects requests without a valid origin (CSRF guard)", async () => {
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const req = new Request(`${SITE_ORIGIN}/api/roadmap/vote`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: "https://evil.example" },
			body: JSON.stringify({ itemId: 1 }),
		});
		const res = await POST(req);
		expect(res.status).toBe(403);
	});

	it("rejects invalid itemId", async () => {
		// SELECT id,status WHERE ?  → returns existing item? doesn't matter, validated first
		stub.getResult = { id: 1, status: "planned" };
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: "not-a-number" }));
		expect(res.status).toBe(400);
	});

	it("returns 404 when item does not exist", async () => {
		stub.getResult = undefined;
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: 42 }));
		expect(res.status).toBe(404);
	});

	it("rejects voting on an archived item (409)", async () => {
		stub.getResult = { id: 42, status: "archived" };
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: 42 }));
		expect(res.status).toBe(409);
	});

	it("inserts a vote and bumps count when first time", async () => {
		stub.getResult = { id: 42, status: "planned" };
		stub.insertChanges = 1; // INSERT actually happened
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: 42 }));
		expect(res.status).toBe(200);
		const json = await res.json();
		expect(json.ok).toBe(true);
		expect(json.itemId).toBe(42);
		expect(json.counted).toBe(true);
		expect(json.voteCount).toBe(1);

		// Confirm the UPDATE ran (vote_count_cached bump)
		const updateRun = stub.runs.find((r) => /UPDATE roadmap_items/i.test(r.sql));
		expect(updateRun).toBeDefined();
	});

	it("returns counted=false when the unique index rejects the INSERT", async () => {
		stub.getResult = { id: 42, status: "planned" };
		stub.insertChanges = 0; // INSERT OR IGNORE → nothing happened
		stub.storedVoteCount = 5; // count stays at previous value
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: 42 }));
		expect(res.status).toBe(200);
		const json = await res.json();
		expect(json.counted).toBe(false);
		expect(json.voteCount).toBe(5);

		// Confirm the UPDATE did NOT run (we don't bump on a dup)
		const updateRun = stub.runs.find((r) => /UPDATE roadmap_items/i.test(r.sql));
		expect(updateRun).toBeUndefined();
	});

	it("rejects invalid email format", async () => {
		stub.getResult = { id: 42, status: "planned" };
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: 42, email: "not-an-email" }));
		expect(res.status).toBe(400);
	});

	it("respects the rate limiter", async () => {
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValueOnce({ success: false, remaining: 0 } as never);
		const { POST } = await import("@/app/api/roadmap/vote/route");
		const res = await POST(buildRequest({ itemId: 42 }));
		expect(res.status).toBe(429);
	});
});
