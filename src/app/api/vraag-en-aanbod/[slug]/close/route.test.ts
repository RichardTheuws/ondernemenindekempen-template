import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	featureFlag: boolean;
	listing: Record<string, unknown> | undefined;
	updatedListing: Record<string, unknown> | undefined;
} = {
	session: null,
	profileRow: undefined,
	featureFlag: true,
	listing: undefined,
	updatedListing: undefined,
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
	readGracePeriodDays: vi.fn(() => 7),
}));

type DbStmt = {
	get?: (...a: unknown[]) => unknown;
	all?: (...a: unknown[]) => unknown;
	run?: (...a: unknown[]) => unknown;
};

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string): DbStmt => {
			if (query.includes("WHERE l.slug = ?") || query.includes("WHERE l.id = ?")) {
				return {
					get: () => fixture.updatedListing ?? fixture.listing,
				};
			}
			if (query.includes("is_moderator") && query.includes("profile_users")) {
				return { get: () => fixture.profileRow };
			}
			if (query.includes("classifieds_images")) {
				return { get: () => undefined, all: () => [] };
			}
			if (query.startsWith("UPDATE classifieds_listings")) {
				return {
					run: () => {
						fixture.updatedListing = {
							...fixture.listing,
							status: "closed",
							closed_at: Math.floor(Date.now() / 1000),
						};
						return { changes: 1 };
					},
				};
			}
			throw new Error(`Unmocked: ${query}`);
		}),
	},
}));

function mockAuth(id = 5, isMod = false) {
	fixture.session = { id, name: "Alice", phone: "+31612345678" };
	fixture.profileRow = {
		id,
		name: "Alice",
		phone: "+31612345678",
		email: "a@b.nl",
		status: "active",
		country_code: "nl",
		trust_level: 2,
		is_moderator: isMod ? 1 : 0,
	};
}

function makeListing(overrides: Record<string, unknown> = {}): Record<string, unknown> {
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
		...overrides,
	};
}

async function callPost(id: number) {
	const { POST } = await import("./route");
	const slug = (fixture.listing?.slug as string | undefined) ?? `listing-${id}`;
	const req = new Request(`http://localhost/api/vraag-en-aanbod/${slug}/close`, {
		method: "POST",
		headers: { origin: "https://www.ondernemenindekempen.nl" },
	});
	return POST(req, { params: Promise.resolve({ slug }) });
}

describe("POST /api/vraag-en-aanbod/[slug]/close", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth(5);
		fixture.featureFlag = true;
		fixture.listing = makeListing();
		fixture.updatedListing = undefined;
	});

	it("closes listing for author", async () => {
		const res = await callPost(1);
		expect(res.status).toBe(200);
		const body = (await res.json()) as { closedAt: number; listing: { status: string } };
		expect(body.closedAt).toBeGreaterThan(0);
		expect(body.listing.status).toBe("closed");
	});

	it("is idempotent on already-closed listing", async () => {
		fixture.listing = makeListing({ status: "closed", closed_at: 1000 });
		const res = await callPost(1);
		expect(res.status).toBe(200);
		const body = (await res.json()) as { closedAt: number };
		expect(body.closedAt).toBe(1000);
	});

	it("blocks non-author non-mod", async () => {
		mockAuth(99, false);
		const res = await callPost(1);
		expect(res.status).toBe(403);
	});

	it("returns 404 for unknown listing", async () => {
		fixture.listing = undefined;
		const res = await callPost(1);
		expect(res.status).toBe(404);
	});
});
