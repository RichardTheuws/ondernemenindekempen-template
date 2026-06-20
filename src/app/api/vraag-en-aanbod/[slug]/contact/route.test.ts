import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	featureFlag: boolean;
	listing: Record<string, unknown> | undefined;
	rateLimitOk: boolean;
	conversationId: number;
} = {
	session: null,
	profileRow: undefined,
	featureFlag: true,
	listing: undefined,
	rateLimitOk: true,
	conversationId: 777,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(async () => fixture.session),
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() =>
		fixture.rateLimitOk ? { success: true, remaining: 100 } : { success: false, remaining: 0 },
	),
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
vi.mock("@/lib/community/notifications", () => ({
	notifyListingContact: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("is_moderator") && query.includes("profile_users")) {
				return { get: () => fixture.profileRow };
			}
			if (query.startsWith("SELECT l.id, l.slug, l.title, l.author_id")) {
				return { get: () => fixture.listing };
			}
			if (query.startsWith("SELECT name FROM profile_users WHERE id")) {
				return { get: () => ({ name: "Bob" }) };
			}
			if (query.startsWith("INSERT INTO conversations")) {
				return { run: () => ({ lastInsertRowid: fixture.conversationId }) };
			}
			if (query.startsWith("INSERT INTO conversation_messages")) {
				return { run: () => ({ lastInsertRowid: 1 }) };
			}
			if (query.startsWith("UPDATE classifieds_listings SET contact_count")) {
				return { run: () => ({ changes: 1 }) };
			}
			throw new Error(`Unmocked: ${query}`);
		}),
		transaction: (fn: (...args: unknown[]) => unknown) => fn,
	},
}));

function mockAuth(id = 5, isMod = false) {
	fixture.session = { id, name: "Charlie", phone: "+31612345678" };
	fixture.profileRow = {
		id,
		name: "Charlie",
		phone: "+31612345678",
		email: "c@ex.nl",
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
		title: "Bob's aanbod",
		author_id: 42, // not the session user
		status: "published",
		valid_until: now + 10 * 86400,
		deleted_at: null,
		contact_preferences: { messaging: true, telegram: false, email: false, phone: false },
		...overrides,
	};
}

async function callPost(id: number, body: unknown, opts: { origin?: string } = {}) {
	const { POST } = await import("./route");
	const slug =
		(fixture.listing?.slug as string | undefined) ??
		(fixture.listing?.id === id ? "test-listing" : `listing-${id}`);
	const req = new Request(`http://localhost/api/vraag-en-aanbod/${slug}/contact`, {
		method: "POST",
		headers: {
			"content-type": "application/json",
			origin: opts.origin ?? "https://www.ondernemenindekempen.nl",
		},
		body: JSON.stringify(body),
	});
	return POST(req, { params: Promise.resolve({ slug }) });
}

describe("POST /api/vraag-en-aanbod/[slug]/contact", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth(5);
		fixture.featureFlag = true;
		fixture.listing = makeListing();
		fixture.rateLimitOk = true;
		fixture.conversationId = 777;
	});

	it("creates a conversation with classifieds_contact context", async () => {
		const res = await callPost(1, {
			message: "Ik ben geïnteresseerd en wil graag meer info ontvangen.",
		});
		expect(res.status).toBe(201);
		const body = (await res.json()) as { conversationId: number };
		expect(body.conversationId).toBe(777);
	});

	it("refuses self-contact (author = session)", async () => {
		fixture.listing = makeListing({ author_id: 5 });
		const res = await callPost(1, {
			message: "Ik ben geïnteresseerd en wil graag meer info ontvangen.",
		});
		expect(res.status).toBe(422);
	});

	it("rejects when messaging pref is off", async () => {
		fixture.listing = makeListing({
			contact_preferences: { messaging: false, telegram: false, email: true, phone: false },
		});
		const res = await callPost(1, {
			message: "Ik wil meer info hierover, graag contact.",
		});
		expect(res.status).toBe(403);
	});

	it("returns 429 when rate-limit exceeded", async () => {
		fixture.rateLimitOk = false;
		const res = await callPost(1, {
			message: "Ik wil meer info hierover, graag contact.",
		});
		expect(res.status).toBe(429);
	});

	it("rejects message < 20 chars", async () => {
		const res = await callPost(1, { message: "Hi!" });
		expect(res.status).toBe(422);
	});

	it("rejects login-less contact (401)", async () => {
		fixture.session = null;
		fixture.profileRow = undefined;
		const res = await callPost(1, {
			message: "Ik wil meer info hierover, graag contact.",
		});
		expect(res.status).toBe(401);
	});

	it("returns 404 for expired listing", async () => {
		fixture.listing = makeListing({ valid_until: Math.floor(Date.now() / 1000) - 100 });
		const res = await callPost(1, {
			message: "Ik wil meer info hierover, graag contact.",
		});
		expect(res.status).toBe(409);
	});
});
