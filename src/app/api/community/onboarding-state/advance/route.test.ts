import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	state: Record<string, unknown> | undefined;
	featureFlag: boolean;
	existingCategories: Array<{ id: number }>;
} = {
	session: null,
	profileRow: undefined,
	state: undefined,
	featureFlag: true,
	existingCategories: [],
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(async () => fixture.session),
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
			if (query.startsWith("SELECT user_id, step, lifecycle")) {
				return { get: () => fixture.state };
			}
			if (query.startsWith("INSERT INTO user_onboarding_state")) {
				return { run: () => ({ changes: 1 }) };
			}
			if (query.startsWith("UPDATE user_onboarding_state")) {
				return {
					run: (..._args: unknown[]) => {
						// Reflect back the new step + lifecycle into fixture.state.
						if (fixture.state) {
							const args = _args as (string | number | null)[];
							fixture.state = {
								...fixture.state,
								step: args[0],
								lifecycle: args[1],
								steps_completed: args[2],
								completed_at: args[3],
								last_seen_at: args[4],
							};
						}
						return { changes: 1 };
					},
				};
			}
			if (query.includes("SELECT id FROM forum_categories")) {
				return { all: () => fixture.existingCategories };
			}
			if (query.startsWith("INSERT OR IGNORE INTO forum_subscriptions")) {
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

async function callPost(body: unknown) {
	const { POST } = await import("./route");
	const req = new Request("http://localhost/api/community/onboarding-state/advance", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("POST /api/community/onboarding-state/advance", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.featureFlag = true;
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
		fixture.existingCategories = [];
	});

	it("advances from ken_ons → profiel_aanvullen", async () => {
		const res = await callPost({ step: "ken_ons" });
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.nextStep).toBe("profiel_aanvullen");
		expect(body.state.step).toBe("profiel_aanvullen");
	});

	it("lifecycle=completed wanneer step=klaar", async () => {
		const res = await callPost({ step: "klaar" });
		const body = await res.json();
		expect(body.state.lifecycle).toBe("completed");
		expect(body.nextStep).toBe(null);
	});

	it("skip-pad → lifecycle=skipped", async () => {
		// When skipping, the UPDATE query is a different shape — ensure prepare mock covers it.
		const res = await callPost({ skip: true });
		expect(res.status).toBe(200);
	});

	it("step=subscribe met categoryIds → maakt subscriptions aan", async () => {
		fixture.existingCategories = [{ id: 10 }, { id: 11 }];
		const res = await callPost({
			step: "subscribe",
			payload: { categoryIds: [10, 11] },
		});
		expect(res.status).toBe(200);
	});

	it("422 bij ongeldige step", async () => {
		const res = await callPost({ step: "hacker" });
		expect(res.status).toBe(422);
	});
});
