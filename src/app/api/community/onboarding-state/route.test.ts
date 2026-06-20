import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	state: Record<string, unknown> | undefined;
	businessRow: Record<string, unknown> | undefined;
	insertedDefault: boolean;
} = {
	session: null,
	profileRow: undefined,
	state: undefined,
	businessRow: undefined,
	insertedDefault: false,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(async () => fixture.session),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM profile_users") && query.includes("is_moderator")) {
				return { get: () => fixture.profileRow };
			}
			if (query.startsWith("SELECT user_id, step, lifecycle")) {
				return { get: () => fixture.state };
			}
			if (query.startsWith("INSERT INTO user_onboarding_state")) {
				return {
					run: () => {
						fixture.insertedDefault = true;
						fixture.state = {
							user_id: 1,
							step: "ken_ons",
							lifecycle: "active",
							steps_completed: "[]",
							started_at: 1,
							completed_at: null,
							skipped_at: null,
							last_seen_at: 1,
						};
						return { changes: 1 };
					},
				};
			}
			if (query.startsWith("UPDATE user_onboarding_state SET last_seen_at")) {
				return { run: () => ({ changes: 1 }) };
			}
			if (query.includes("FROM profile_users pu") && query.includes("businesses")) {
				return { get: () => fixture.businessRow };
			}
			if (query.includes("FROM forum_categories") && query.includes("pillar")) {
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
	fixture.businessRow = {
		name: "Alice Consulting",
		email: "a@b.nl",
		phone: "+31612345678",
		short_description: null,
		logo_url: null,
	};
}

async function callGet() {
	const { GET } = await import("./route");
	return GET();
}

describe("GET /api/community/onboarding-state", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.state = undefined;
		fixture.insertedDefault = false;
	});

	it("maakt default rij aan wanneer user nog niet in onboarding-state zit", async () => {
		const res = await callGet();
		expect(res.status).toBe(200);
		expect(fixture.insertedDefault).toBe(true);
		const body = await res.json();
		expect(body.state.step).toBe("ken_ons");
		expect(body.state.lifecycle).toBe("active");
	});

	it("retourneert bestaande state + bumpt last_seen_at", async () => {
		fixture.state = {
			user_id: 1,
			step: "subscribe",
			lifecycle: "active",
			steps_completed: '["ken_ons","profiel_aanvullen"]',
			started_at: 100,
			completed_at: null,
			skipped_at: null,
			last_seen_at: 101,
		};
		const res = await callGet();
		const body = await res.json();
		expect(body.state.step).toBe("subscribe");
		expect(body.state.stepsCompleted).toEqual(["ken_ons", "profiel_aanvullen"]);
	});

	it("bevat profileCompleteness + recommendedCategories", async () => {
		const res = await callGet();
		const body = await res.json();
		expect(body.profileCompleteness).toBeDefined();
		expect(body.profileCompleteness.percentage).toBeGreaterThanOrEqual(0);
		expect(Array.isArray(body.recommendedCategories)).toBe(true);
	});
});
