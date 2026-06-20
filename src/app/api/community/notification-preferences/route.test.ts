import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	storedPrefs: Array<{ channel: string; event_type: string; enabled: number }>;
	featureFlag: boolean;
	tgLinked: boolean;
} = {
	session: null,
	profileRow: undefined,
	storedPrefs: [],
	featureFlag: true,
	tgLinked: false,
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
			if (query.startsWith("SELECT channel, event_type, enabled")) {
				return { all: () => fixture.storedPrefs };
			}
			if (query.includes("FROM telegram_links")) {
				return { get: () => (fixture.tgLinked ? { 1: 1 } : undefined) };
			}
			if (query.startsWith("INSERT INTO notification_preferences")) {
				return { run: () => ({ changes: 1 }) };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
		transaction: (fn: (...args: unknown[]) => unknown) => fn,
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

async function callPatch(body: unknown) {
	const { PATCH } = await import("./route");
	const req = new Request("http://localhost/api/community/notification-preferences", {
		method: "PATCH",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return PATCH(req);
}

describe("GET /api/community/notification-preferences", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.storedPrefs = [];
		fixture.featureFlag = true;
		fixture.tgLinked = false;
	});

	it("returns defaults wanneer user nog geen prefs opgeslagen heeft", async () => {
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = await res.json();
		// Defaults: in_app=true voor alles, email=on voor een subset, telegram=off.
		expect(body.preferences.preferences.mention.in_app).toBe(true);
		expect(body.preferences.preferences.mention.email).toBe(true);
		expect(body.preferences.preferences.mention.telegram).toBe(false);
		expect(body.preferences.digestFrequency).toBe("weekly");
		expect(body.preferences.telegramLinked).toBe(false);
	});

	it("override: stored row overrulet default", async () => {
		fixture.storedPrefs = [{ channel: "email", event_type: "mention", enabled: 0 }];
		const res = await callGet();
		const body = await res.json();
		expect(body.preferences.preferences.mention.email).toBe(false);
	});

	it("401 wanneer niet ingelogd", async () => {
		fixture.session = null;
		const res = await callGet();
		expect(res.status).toBe(401);
	});
});

describe("PATCH /api/community/notification-preferences", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.storedPrefs = [];
		fixture.featureFlag = true;
	});

	it("persists updates + returns updated matrix", async () => {
		const res = await callPatch({
			updates: [{ channel: "email", eventType: "mention", enabled: false }],
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.ok).toBe(true);
		expect(body.preferences.preferences).toBeDefined();
	});

	it("rejects invalid channel → 422", async () => {
		const res = await callPatch({
			updates: [{ channel: "fax", eventType: "mention", enabled: true }],
		});
		expect(res.status).toBe(422);
	});

	it("rejects invalid event-type → 422", async () => {
		const res = await callPatch({
			updates: [{ channel: "email", eventType: "bogus", enabled: true }],
		});
		expect(res.status).toBe(422);
	});
});
