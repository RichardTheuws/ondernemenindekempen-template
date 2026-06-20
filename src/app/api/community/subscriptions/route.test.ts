import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	userSubs: Array<Record<string, unknown>>;
	categoryExists: boolean;
	threadExists: { id: number; deleted_at: number | null } | undefined;
	featureFlag: boolean;
	upsertedRow: Record<string, unknown> | undefined;
} = {
	session: null,
	profileRow: undefined,
	userSubs: [],
	categoryExists: true,
	threadExists: undefined,
	featureFlag: true,
	upsertedRow: undefined,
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
vi.mock("@/lib/community/feature-flag", () => ({
	isCommunityEnabled: vi.fn(async () => fixture.featureFlag),
	assertCommunityEnabled: vi.fn(async () => {
		if (!fixture.featureFlag) {
			const { CommunityError } = await import("@/lib/community/errors");
			throw new CommunityError("E_FTS_INDEX_UNAVAILABLE");
		}
	}),
	readCommunityEnabledFromDb: vi.fn(() => fixture.featureFlag),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM profile_users") && query.includes("is_moderator")) {
				return { get: () => fixture.profileRow };
			}
			if (query.startsWith("SELECT id, user_id, target_type")) {
				return {
					all: () => fixture.userSubs,
					get: () => fixture.upsertedRow,
				};
			}
			if (query.startsWith("SELECT id FROM forum_categories")) {
				return { get: () => (fixture.categoryExists ? { id: 1 } : undefined) };
			}
			if (query.startsWith("SELECT id, deleted_at FROM forum_threads")) {
				return { get: () => fixture.threadExists };
			}
			if (query.startsWith("INSERT INTO forum_subscriptions")) {
				return { run: () => ({ lastInsertRowid: 77 }) };
			}
			if (query.includes("FROM forum_categories") && query.includes("pillar")) {
				return { all: () => [] };
			}
			if (query.includes("FROM forum_threads") && query.includes("JOIN profile_users")) {
				return { all: () => [] };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
	},
}));

function mockAuth() {
	fixture.session = { id: 1, name: "Alice", phone: "+31612345678" };
	fixture.profileRow = {
		id: 1,
		name: "Alice",
		phone: "+31612345678",
		email: "a@b.nl",
		status: "active",
		country_code: "nl",
		trust_level: 2,
		is_moderator: 0,
	};
}

async function callGet() {
	const { GET } = await import("./route");
	return GET();
}

async function callPost(body: unknown) {
	const { POST } = await import("./route");
	const req = new Request("http://localhost/api/community/subscriptions", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("GET /api/community/subscriptions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.userSubs = [];
		fixture.featureFlag = true;
	});

	it("returns empty lists when user heeft geen subscriptions", async () => {
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.categories).toEqual([]);
		expect(body.threads).toEqual([]);
	});

	it("401 wanneer niet ingelogd", async () => {
		fixture.session = null;
		const res = await callGet();
		expect(res.status).toBe(401);
	});
});

describe("POST /api/community/subscriptions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.upsertedRow = {
			id: 77,
			user_id: 1,
			target_type: "category",
			target_id: 5,
			notification_level: "all",
			digest_frequency: "weekly",
			muted_until: null,
			created_at: 123,
		};
		fixture.categoryExists = true;
		fixture.threadExists = { id: 10, deleted_at: null };
		fixture.featureFlag = true;
	});

	it("toggle category subscription — returns upserted row", async () => {
		const res = await callPost({
			targetType: "category",
			targetId: 5,
			notificationLevel: "all",
			digestFrequency: "weekly",
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.ok).toBe(true);
		expect(body.subscription.targetType).toBe("category");
		expect(body.subscription.notificationLevel).toBe("all");
	});

	it("toggle thread subscription met thread-lookup", async () => {
		fixture.upsertedRow = {
			id: 78,
			user_id: 1,
			target_type: "thread",
			target_id: 10,
			notification_level: "mentions",
			digest_frequency: "weekly",
			muted_until: null,
			created_at: 123,
		};
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			notificationLevel: "mentions",
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.subscription.targetType).toBe("thread");
	});

	it("422 bij ongeldige notification-level", async () => {
		const res = await callPost({
			targetType: "category",
			targetId: 5,
			notificationLevel: "bogus",
		});
		expect(res.status).toBe(422);
	});

	it("404 wanneer target category niet bestaat", async () => {
		fixture.categoryExists = false;
		const res = await callPost({
			targetType: "category",
			targetId: 999,
			notificationLevel: "all",
		});
		expect(res.status).toBe(404);
		const body = await res.json();
		expect(body.error.code).toBe("E_CATEGORY_NOT_FOUND");
	});

	it("404 wanneer thread niet bestaat", async () => {
		fixture.threadExists = undefined;
		const res = await callPost({
			targetType: "thread",
			targetId: 999,
			notificationLevel: "all",
		});
		expect(res.status).toBe(404);
	});
});
