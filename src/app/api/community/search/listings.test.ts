import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Search-route listings integration — Sprint 3.
 *
 * Verifies that when `classifieds.enabled=true`, `POST /api/community/search`
 * includes listing-hits in the result array (SearchResultHit `type: 'listing'`).
 */

const fixture: {
	communityOn: boolean;
	classifiedsOn: boolean;
	listingMatches: Array<Record<string, unknown>>;
	listingCount: number;
} = {
	communityOn: true,
	classifiedsOn: true,
	listingMatches: [],
	listingCount: 0,
};

vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/community/feature-flag", () => ({
	isCommunityEnabled: vi.fn(async () => fixture.communityOn),
	assertCommunityEnabled: vi.fn(async () => {}),
	readCommunityEnabledFromDb: vi.fn(() => fixture.communityOn),
}));
vi.mock("@/lib/classifieds/feature-flag", () => ({
	isClassifiedsEnabled: vi.fn(async () => fixture.classifiedsOn),
	assertClassifiedsEnabled: vi.fn(async () => {}),
	readClassifiedsEnabledFromDb: vi.fn(() => fixture.classifiedsOn),
	readGracePeriodDays: vi.fn(() => 7),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM forum_threads_fts") && query.includes("SELECT t.id")) {
				return { all: () => [] };
			}
			if (query.includes("FROM forum_threads_fts") && query.includes("COUNT(*)")) {
				return { get: () => ({ n: 0 }) };
			}
			if (query.includes("FROM forum_comments_fts") && query.includes("SELECT c.id")) {
				return { all: () => [] };
			}
			if (query.includes("FROM forum_comments_fts") && query.includes("COUNT(*)")) {
				return { get: () => ({ n: 0 }) };
			}
			if (query.includes("FROM classifieds_listings_fts") && query.includes("SELECT l.*")) {
				return { all: () => fixture.listingMatches };
			}
			if (query.includes("FROM classifieds_listings_fts") && query.includes("COUNT(*)")) {
				return { get: () => ({ n: fixture.listingCount }) };
			}
			if (query.includes("classifieds_images") && query.includes("LIMIT 1")) {
				return { get: () => undefined };
			}
			if (query.includes("SELECT emoji, COUNT(*)")) {
				return { all: () => [] };
			}
			throw new Error(`Unmocked: ${query}`);
		}),
	},
}));

function makeListingMatch(id: number, overrides: Record<string, unknown> = {}) {
	const now = Math.floor(Date.now() / 1000);
	return {
		id,
		slug: `match-${id}`,
		author_id: 5,
		type: "aanbod",
		category_id: 1,
		title: `Match ${id}`,
		description: "Relevant description",
		description_html: "<p>Relevant description</p>",
		price_cents: 5000,
		price_vat_included: 0,
		currency: "EUR",
		valid_until: now + 10 * 86400,
		gemeente_slug: "bergeijk",
		country: "nl",
		status: "published",
		contact_preferences: '{"messaging":true,"telegram":false,"email":false,"phone":false}',
		view_count: 0,
		contact_count: 0,
		report_count: 0,
		created_at: now,
		updated_at: now,
		closed_at: null,
		deleted_at: null,
		author_name: "Alice",
		gemeente_name: "Bergeijk",
		category_name: "Test",
		snippet: "matching <mark>term</mark> found",
		...overrides,
	};
}

async function callPost(body: unknown) {
	const { POST } = await import("./route");
	const req = new Request("http://localhost/api/community/search", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("POST /api/community/search — classifieds integration", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.communityOn = true;
		fixture.classifiedsOn = true;
		fixture.listingMatches = [];
		fixture.listingCount = 0;
	});

	it("returns listing hits when classifieds is ON", async () => {
		fixture.listingMatches = [makeListingMatch(42)];
		fixture.listingCount = 1;
		const res = await callPost({ q: "term" });
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			results: Array<{ type: string; listing?: { slug: string }; snippet?: string }>;
			pagination: { total: number };
		};
		const listingHits = body.results.filter((r) => r.type === "listing");
		expect(listingHits).toHaveLength(1);
		expect(listingHits[0].listing?.slug).toBe("match-42");
		expect(listingHits[0].snippet).toContain("<mark>");
	});

	it("skips listing-search when flag is OFF", async () => {
		fixture.classifiedsOn = false;
		fixture.listingMatches = [makeListingMatch(1)];
		const res = await callPost({ q: "term" });
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			results: Array<{ type: string }>;
		};
		expect(body.results.filter((r) => r.type === "listing")).toHaveLength(0);
	});

	it("honours `types: ['thread']` filter and skips listings", async () => {
		fixture.listingMatches = [makeListingMatch(1)];
		fixture.listingCount = 1;
		const res = await callPost({ q: "term", types: ["thread"] });
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			results: Array<{ type: string }>;
		};
		expect(body.results.filter((r) => r.type === "listing")).toHaveLength(0);
	});
});
