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

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("WHERE l.slug = ?") && !query.includes("!= ?")) {
				return { get: () => fixture.listing };
			}
			if (query.includes("WHERE l.id = ?") && !query.includes("!= ?")) {
				return { get: () => fixture.updatedListing ?? fixture.listing };
			}
			if (query.includes("WHERE l.id != ?")) {
				return { all: () => [] };
			}
			if (query.includes("is_moderator") && query.includes("profile_users")) {
				return { get: () => fixture.profileRow };
			}
			if (query.includes("classifieds_images") && query.includes("LIMIT 1")) {
				return { get: () => undefined };
			}
			if (query.includes("SELECT id, listing_id, path, sort_order")) {
				return { all: () => [] };
			}
			if (query.startsWith("UPDATE classifieds_listings")) {
				return { run: () => ({ changes: 1 }) };
			}
			throw new Error(`Unmocked: ${query}`);
		}),
		transaction: (fn: (...args: unknown[]) => unknown) => fn,
	},
}));

function mockAuth(id = 5, isMod = false) {
	fixture.session = { id, name: "User", phone: "+31612345678" };
	fixture.profileRow = {
		id,
		name: "User",
		phone: "+31612345678",
		email: "u@ex.nl",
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
		description: "Test description long enough to pass",
		description_html: "<p>Test description long enough to pass</p>",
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
		category_name: "Test",
		...overrides,
	};
}

async function callGet(slug = "test-listing") {
	const { GET } = await import("./route");
	const req = new Request(`http://localhost/api/vraag-en-aanbod/${slug}`);
	return GET(req, { params: Promise.resolve({ slug }) });
}

async function callPatch(slug: string, body: unknown) {
	const { PATCH } = await import("./route");
	const req = new Request(`http://localhost/api/vraag-en-aanbod/${slug}`, {
		method: "PATCH",
		headers: {
			"content-type": "application/json",
			origin: "https://www.ondernemenindekempen.nl",
		},
		body: JSON.stringify(body),
	});
	return PATCH(req, { params: Promise.resolve({ slug }) });
}

async function callDelete(slug: string) {
	const { DELETE } = await import("./route");
	const req = new Request(`http://localhost/api/vraag-en-aanbod/${slug}`, {
		method: "DELETE",
		headers: { origin: "https://www.ondernemenindekempen.nl" },
	});
	return DELETE(req, { params: Promise.resolve({ slug }) });
}

describe("GET /api/vraag-en-aanbod/[slug]", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.session = null;
		fixture.profileRow = undefined;
		fixture.featureFlag = true;
		fixture.listing = makeListing();
		fixture.updatedListing = undefined;
	});

	it("returns detail for a published listing", async () => {
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = (await res.json()) as { listing: { slug: string; status: string } };
		expect(body.listing.slug).toBe("test-listing");
		expect(body.listing.status).toBe("published");
	});

	it("returns 404 when listing does not exist", async () => {
		fixture.listing = undefined;
		const res = await callGet("nope");
		expect(res.status).toBe(404);
	});

	it("returns 404 for closed listing (public UX)", async () => {
		fixture.listing = makeListing({ status: "closed" });
		const res = await callGet();
		expect(res.status).toBe(404);
	});

	it("returns 404 for expired listing", async () => {
		fixture.listing = makeListing({ status: "expired" });
		const res = await callGet();
		expect(res.status).toBe(404);
	});

	it("canEdit=true for author inside 15-min window", async () => {
		mockAuth(5);
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = (await res.json()) as { canEdit: boolean };
		expect(body.canEdit).toBe(true);
	});
});

describe("PATCH /api/vraag-en-aanbod/[slug]", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth(5);
		fixture.featureFlag = true;
		fixture.listing = makeListing();
		fixture.updatedListing = makeListing({ title: "Edited title here" });
	});

	it("allows author to edit within window", async () => {
		const res = await callPatch("test-listing", { title: "Edited title here" });
		expect(res.status).toBe(200);
	});

	it("blocks non-author non-mod", async () => {
		mockAuth(99, false);
		const res = await callPatch("test-listing", { title: "Hacker edit" });
		expect(res.status).toBe(403);
	});

	it("rejects empty update body", async () => {
		const res = await callPatch("test-listing", {});
		expect(res.status).toBe(422);
	});

	it("blocks edits on closed listing", async () => {
		fixture.listing = makeListing({ status: "closed", author_id: 5 });
		const res = await callPatch("test-listing", { title: "New title" });
		expect(res.status).toBe(409);
	});
});

describe("DELETE /api/vraag-en-aanbod/[slug] (soft-close)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth(5);
		fixture.featureFlag = true;
		fixture.listing = makeListing();
		fixture.updatedListing = makeListing({
			status: "closed",
			closed_at: Math.floor(Date.now() / 1000),
		});
	});

	it("soft-closes listing (author)", async () => {
		const res = await callDelete("test-listing");
		expect(res.status).toBe(200);
		const body = (await res.json()) as { closedAt: number };
		expect(body.closedAt).toBeGreaterThan(0);
	});

	it("idempotent on already-closed listing", async () => {
		fixture.listing = makeListing({ status: "closed", closed_at: 1000 });
		const res = await callDelete("test-listing");
		expect(res.status).toBe(200);
	});

	it("blocks non-author non-mod", async () => {
		mockAuth(99, false);
		const res = await callDelete("test-listing");
		expect(res.status).toBe(403);
	});
});
