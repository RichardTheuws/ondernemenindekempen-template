import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Fixture rows returned per entity. The db mock picks the right bucket by
// inspecting which columns the route selected (location → associations,
// city → businesses, title → articles).
const fixture: {
	associationRows: Array<Record<string, unknown>>;
	businessRows: Array<Record<string, unknown>>;
	articleRows: Array<Record<string, unknown>>;
} = {
	associationRows: [],
	businessRows: [],
	articleRows: [],
};

vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/analytics", () => ({ trackSearchQuery: vi.fn() }));
// Force the businesses FTS path to return no ids so the business bucket stays
// empty unless a fixture explicitly fills it via the LIKE fallback.
vi.mock("@/lib/db/search", () => ({ searchBusinessIds: vi.fn(() => []) }));

vi.mock("@/lib/db", () => {
	const chain = {
		_kind: null as "assoc" | "biz" | "art" | null,
		select(cols: Record<string, unknown>) {
			this._kind = cols.location !== undefined ? "assoc" : cols.city !== undefined ? "biz" : "art";
			return this;
		},
		from() {
			return this;
		},
		where() {
			return this;
		},
		limit() {
			return this;
		},
		all() {
			if (this._kind === "assoc") return fixture.associationRows;
			if (this._kind === "biz") return fixture.businessRows;
			return fixture.articleRows;
		},
	};
	return { db: chain };
});

async function callGet(q: string) {
	const { GET } = await import("./route");
	const req = new NextRequest(`http://localhost/api/search?q=${encodeURIComponent(q)}`);
	return GET(req);
}

describe("GET /api/search — associations", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.associationRows = [];
		fixture.businessRows = [];
		fixture.articleRows = [];
	});

	it("includes matching ondernemersverenigingen in the response", async () => {
		fixture.associationRows = [
			{ slug: "veldhoven-verbindt", name: "Veldhoven Verbindt", location: "Veldhoven" },
		];
		const res = await callGet("veldhoven verbindt");
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.associations).toHaveLength(1);
		expect(body.associations[0]).toEqual({
			slug: "veldhoven-verbindt",
			name: "Veldhoven Verbindt",
			location: "Veldhoven",
		});
	});

	it("always exposes an associations array (shape contract), even when empty", async () => {
		const res = await callGet("zzqq");
		const body = await res.json();
		expect(Array.isArray(body.associations)).toBe(true);
		expect(body.associations).toEqual([]);
	});

	it("returns empty associations array for too-short queries", async () => {
		const res = await callGet("x");
		const body = await res.json();
		expect(body.associations).toEqual([]);
	});
});
