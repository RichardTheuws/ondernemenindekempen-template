import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	featureFlag: boolean;
	duplicate: boolean;
	openCountAfterInsert: number;
	threadExists: { id: number; deleted_at: number | null } | undefined;
	currentStatus: string;
} = {
	session: null,
	profileRow: undefined,
	featureFlag: true,
	duplicate: false,
	openCountAfterInsert: 1,
	threadExists: undefined,
	currentStatus: "published",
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
vi.mock("@/lib/community/notifications", () => ({
	notifyReportCreated: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM profile_users") && query.includes("is_moderator")) {
				return { get: () => fixture.profileRow };
			}
			if (query.startsWith("SELECT id, deleted_at FROM forum_threads")) {
				return { get: () => fixture.threadExists };
			}
			if (query.startsWith("SELECT id FROM content_reports")) {
				return { get: () => (fixture.duplicate ? { id: 1 } : undefined) };
			}
			if (query.startsWith("INSERT INTO content_reports")) {
				return { run: () => ({ lastInsertRowid: 101 }) };
			}
			if (query.startsWith("UPDATE forum_threads SET report_count")) {
				return { run: () => ({ changes: 1 }) };
			}
			if (query.includes("SELECT COUNT(*) as n FROM content_reports")) {
				return { get: () => ({ n: fixture.openCountAfterInsert }) };
			}
			if (query.startsWith("SELECT status FROM forum_threads")) {
				return { get: () => ({ status: fixture.currentStatus }) };
			}
			if (query.startsWith("UPDATE forum_threads SET status = 'under_review'")) {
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
	const req = new Request("http://localhost/api/community/reports", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("POST /api/community/reports", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth();
		fixture.featureFlag = true;
		fixture.duplicate = false;
		fixture.openCountAfterInsert = 1;
		fixture.threadExists = { id: 10, deleted_at: null };
		fixture.currentStatus = "published";
	});

	it("creates report + notify mods", async () => {
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			reason: "spam",
			altchaSolution: "stub-solution",
		});
		expect(res.status).toBe(201);
		const body = await res.json();
		expect(body.ok).toBe(true);
		expect(body.reportId).toBe(101);
		expect(body.targetWentUnderReview).toBe(false);
		const { notifyReportCreated } = await import("@/lib/community/notifications");
		expect(vi.mocked(notifyReportCreated)).toHaveBeenCalledWith(101);
	});

	it("auto-review wanneer tweede report binnenkomt", async () => {
		fixture.openCountAfterInsert = 2;
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			reason: "spam",
			altchaSolution: "x",
		});
		const body = await res.json();
		expect(body.targetWentUnderReview).toBe(true);
	});

	it("duplicate reporter+target → 409 E_REPORT_DUPLICATE", async () => {
		fixture.duplicate = true;
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			reason: "spam",
			altchaSolution: "x",
		});
		expect(res.status).toBe(409);
		const body = await res.json();
		expect(body.error.code).toBe("E_REPORT_DUPLICATE");
	});

	it("rate-limit 5/dag → 429 E_REPORT_RATE_LIMIT", async () => {
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValueOnce({ success: false, remaining: 0 });
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			reason: "spam",
			altchaSolution: "x",
		});
		expect(res.status).toBe(429);
		const body = await res.json();
		expect(body.error.code).toBe("E_REPORT_RATE_LIMIT");
	});

	it("reason=other zonder details → 422 validation", async () => {
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			reason: "other",
			altchaSolution: "x",
		});
		expect(res.status).toBe(422);
	});

	it("ontbrekende altchaSolution → 422 E_ALTCHA_FAILED", async () => {
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			reason: "spam",
			altchaSolution: "",
		});
		expect(res.status).toBe(422);
		const body = await res.json();
		expect(body.error.code).toBe("E_ALTCHA_FAILED");
	});
});
