import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	rows: Array<Record<string, unknown>>;
	total: number;
} = { rows: [], total: 0 };

// unstable_cache passes through directly (no caching in test env).
vi.mock("next/cache", () => ({
	unstable_cache: (fn: (...args: unknown[]) => unknown) => fn,
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("SELECT l.id")) {
				return { all: () => fixture.rows };
			}
			if (query.includes("SELECT COUNT(*) as n FROM moderation_log")) {
				return { get: () => ({ n: fixture.total }) };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
	},
}));

async function callGet(search = "") {
	const { GET } = await import("./route");
	const req = new Request(`http://localhost/api/community/moderation-log${search}`);
	return GET(req);
}

describe("GET /api/community/moderation-log", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.rows = [];
		fixture.total = 0;
	});

	it("empty log → returns [] + total=0", async () => {
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.entries).toEqual([]);
		expect(body.pagination.total).toBe(0);
	});

	it("paginated — respecteert ?page=2", async () => {
		fixture.rows = [];
		fixture.total = 120;
		const res = await callGet("?page=2");
		const body = await res.json();
		expect(body.pagination.page).toBe(2);
		expect(body.pagination.hasMore).toBe(true);
	});

	it("returns moderation entries met correct shape", async () => {
		fixture.rows = [
			{
				id: 1,
				actor_id: 5,
				actor_name: "Richard",
				actor_role: "moderator",
				target_type: "thread",
				target_id: 42,
				target_slug: "spam-topic",
				target_category_slug: null,
				thread_category_slug: "algemeen",
				action: "hide",
				reason_code: "hide",
				reason_public_text: "Verborgen wegens spam",
				related_report_id: 99,
				created_at: 1000,
			},
		];
		fixture.total = 1;
		const res = await callGet();
		const body = await res.json();
		expect(body.entries).toHaveLength(1);
		expect(body.entries[0].action).toBe("hide");
		expect(body.entries[0].targetUrl).toBe("/community/algemeen/spam-topic");
		// sensitive fields moeten niet in response
		expect(body.entries[0].resolutionNotes).toBeUndefined();
	});

	it("no auth-gate: wordt ook zonder sessie geserveerd (transparantie-regel)", async () => {
		// No session mock wired — proves publiek-readable
		const res = await callGet();
		expect(res.status).toBe(200);
	});
});
