import { beforeEach, describe, expect, it, vi } from "vitest";

interface Row extends Record<string, unknown> {
	id: number;
	slug: string;
	author_id: number;
	type: string;
	category_id: number | null;
	title: string;
	description: string;
	description_html: string;
	price_cents: number | null;
	price_vat_included: number;
	currency: string;
	valid_until: number;
	gemeente_slug: string | null;
	country: string;
	status: string;
	contact_preferences: string;
	view_count: number;
	contact_count: number;
	report_count: number;
	created_at: number;
	updated_at: number;
	closed_at: number | null;
	deleted_at: number | null;
	author_name?: string;
	gemeente_name?: string | null;
	category_name?: string | null;
}

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	featureFlag: boolean;
	listings: Row[];
	slugExistsResult: { 1: number } | undefined;
	insertRowId: number;
} = {
	session: null,
	profileRow: undefined,
	featureFlag: true,
	listings: [],
	slugExistsResult: undefined,
	insertRowId: 123,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(async () => fixture.session),
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/classifieds/feature-flag", () => ({
	isClassifiedsEnabled: vi.fn(async () => fixture.featureFlag),
	assertClassifiedsEnabled: vi.fn(async () => {
		if (!fixture.featureFlag) {
			const { CommunityError } = await import("@/lib/community/errors");
			throw new CommunityError("E_FTS_INDEX_UNAVAILABLE");
		}
	}),
	readClassifiedsEnabledFromDb: vi.fn(() => fixture.featureFlag),
	readGracePeriodDays: vi.fn(() => 7),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			// profile_users trust-level lookup
			if (query.includes("FROM profile_users") && query.includes("is_moderator")) {
				return { get: () => fixture.profileRow };
			}
			// Slug uniqueness
			if (query.startsWith("SELECT 1 FROM classifieds_listings WHERE slug")) {
				return { get: () => fixture.slugExistsResult };
			}
			// Hero-image lookup (called via toListingSummary)
			if (query.includes("classifieds_images") && query.includes("LIMIT 1")) {
				return { get: () => undefined };
			}
			// Category / gemeente existence
			if (query.startsWith("SELECT id FROM categories")) {
				return { get: () => ({ id: 1 }) };
			}
			if (query.startsWith("SELECT slug FROM gemeenten")) {
				return { get: () => ({ slug: "bergeijk" }) };
			}
			// List with WHERE
			if (
				query.includes("FROM classifieds_listings l") &&
				query.includes("ORDER BY") &&
				!query.includes("COUNT(")
			) {
				return { all: () => fixture.listings };
			}
			// Count
			if (query.includes("SELECT COUNT(*) as n") && query.includes("FROM classifieds_listings")) {
				return { get: () => ({ n: fixture.listings.length }) };
			}
			// Facets
			if (query.includes("SELECT l.type as key") || query.includes("SELECT l.country as key")) {
				return { all: () => [] };
			}
			if (query.includes("FROM categories c") && query.includes("classifieds_listings")) {
				return { all: () => [] };
			}
			if (query.includes("FROM gemeenten g") && query.includes("classifieds_listings")) {
				return { all: () => [] };
			}
			// Insert
			if (query.startsWith("INSERT INTO classifieds_listings")) {
				return { run: () => ({ lastInsertRowid: fixture.insertRowId }) };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
		transaction: (fn: (...args: unknown[]) => unknown) => fn,
	},
}));

function mockAuth(trustLevel = 2, isMod = false) {
	fixture.session = { id: 5, name: "Alice", phone: "+31612345678" };
	fixture.profileRow = {
		id: 5,
		name: "Alice",
		phone: "+31612345678",
		email: "a@b.nl",
		status: "active",
		country_code: "nl",
		trust_level: trustLevel,
		is_moderator: isMod ? 1 : 0,
	};
}

function makeRow(overrides: Partial<Row> = {}): Row {
	const now = Math.floor(Date.now() / 1000);
	return {
		id: 1,
		slug: "test-listing",
		author_id: 5,
		type: "aanbod",
		category_id: 1,
		title: "Test",
		description: "Test description long enough",
		description_html: "<p>Test description long enough</p>",
		price_cents: 5000,
		price_vat_included: 0,
		currency: "EUR",
		valid_until: now + 30 * 86400,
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
		category_name: "Zakelijke dienstverlening",
		...overrides,
	};
}

async function callGet(url = "http://localhost/api/vraag-en-aanbod") {
	const { GET } = await import("./route");
	const req = new Request(url);
	return GET(req);
}

async function callPost(body: unknown, opts: { origin?: string } = {}) {
	const { POST } = await import("./route");
	const req = new Request("http://localhost/api/vraag-en-aanbod", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			origin: opts.origin ?? "https://www.ondernemenindekempen.nl",
		},
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("GET /api/vraag-en-aanbod", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.session = null;
		fixture.featureFlag = true;
		fixture.listings = [];
		fixture.slugExistsResult = undefined;
	});

	it("returns empty list when no listings match", async () => {
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = (await res.json()) as { listings: unknown[]; pagination: { total: number } };
		expect(body.listings).toEqual([]);
		expect(body.pagination.total).toBe(0);
	});

	it("returns 503 when feature-flag is OFF", async () => {
		fixture.featureFlag = false;
		const res = await callGet();
		expect(res.status).toBe(503);
	});

	it("applies type filter", async () => {
		fixture.listings = [makeRow({ id: 10, type: "vraag" })];
		const res = await callGet("http://localhost/api/vraag-en-aanbod?type=vraag");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { listings: Array<{ type: string }> };
		expect(body.listings[0].type).toBe("vraag");
	});

	it("rejects unknown type param", async () => {
		const res = await callGet("http://localhost/api/vraag-en-aanbod?type=bogus");
		expect(res.status).toBe(422);
	});

	it("rejects unknown country param", async () => {
		const res = await callGet("http://localhost/api/vraag-en-aanbod?country=fr");
		expect(res.status).toBe(422);
	});

	it("accepts price-range and gemeente filters", async () => {
		fixture.listings = [makeRow({ id: 11 })];
		const res = await callGet(
			"http://localhost/api/vraag-en-aanbod?priceMin=1000&priceMax=10000&gemeente=bergeijk",
		);
		expect(res.status).toBe(200);
	});

	it("paginates correctly", async () => {
		fixture.listings = [makeRow({ id: 1 })];
		const res = await callGet("http://localhost/api/vraag-en-aanbod?page=2&perPage=5");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { pagination: { page: number; perPage: number } };
		expect(body.pagination.page).toBe(2);
		expect(body.pagination.perPage).toBe(5);
	});
});

describe("POST /api/vraag-en-aanbod", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth(2, false);
		fixture.featureFlag = true;
		fixture.listings = [];
		fixture.slugExistsResult = undefined;
		fixture.insertRowId = 42;
	});

	it("creates a listing and returns 201 + slug", async () => {
		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Een mooie beschrijving die lang genoeg is voor de validator",
			priceCents: 5000,
			validUntilDays: 30,
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
		});
		expect(res.status).toBe(201);
		const body = (await res.json()) as { ok: boolean; listingId: number; slug: string };
		expect(body.ok).toBe(true);
		expect(body.listingId).toBe(42);
		expect(body.slug).toBe("mijn-aanbod");
	});

	it("rejects title < 6 chars", async () => {
		const res = await callPost({
			type: "aanbod",
			title: "Hi",
			description: "Lang genoeg voor validatie want twintig tekens minimaal",
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
		});
		expect(res.status).toBe(422);
	});

	it("rejects description < 20 chars", async () => {
		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Te kort",
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
		});
		expect(res.status).toBe(422);
	});

	it("rejects without login (401)", async () => {
		fixture.session = null;
		fixture.profileRow = undefined;
		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Lang genoeg voor validatie.",
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
		});
		expect(res.status).toBe(401);
	});

	it("honeypot trigger returns 422", async () => {
		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Lang genoeg voor validatie.",
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
			websiteUrl: "http://bot.example",
		});
		expect(res.status).toBe(422);
	});

	it("blocks listings above €10K for trust 0", async () => {
		mockAuth(0, false);
		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Lang genoeg voor validatie.",
			priceCents: 1_500_000,
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
		});
		expect(res.status).toBe(403);
	});

	it("auto-slug uses suffix on collision", async () => {
		// First prepare call returns hit, second returns empty.
		let callCount = 0;
		fixture.slugExistsResult = { 1: 1 } as { 1: number };
		// Override the mock to provide a different result per call on exists.get
		const mod = await import("@/lib/db");
		const origPrepare = mod.sqlite.prepare;
		(mod.sqlite as unknown as { prepare: unknown }).prepare = vi.fn((q: string) => {
			if (q.startsWith("SELECT 1 FROM classifieds_listings WHERE slug")) {
				return {
					get: () => {
						callCount += 1;
						return callCount === 1 ? { 1: 1 } : undefined;
					},
				};
			}
			return (origPrepare as unknown as (s: string) => unknown)(q);
		});

		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Lang genoeg voor validatie en dit is nog wat meer tekst.",
			country: "nl",
			contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
		});
		// Restore
		(mod.sqlite as unknown as { prepare: unknown }).prepare = origPrepare;
		expect(res.status).toBe(201);
		const body = (await res.json()) as { slug: string };
		expect(body.slug).toBe("mijn-aanbod-2");
	});

	it("requires at least one contact-method", async () => {
		const res = await callPost({
			type: "aanbod",
			title: "Mijn aanbod",
			description: "Lang genoeg voor validatie van twintig tekens.",
			country: "nl",
			contactPreferences: { messaging: false, telegram: false, email: false, phone: false },
		});
		expect(res.status).toBe(422);
	});
});
