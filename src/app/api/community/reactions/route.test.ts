import { beforeEach, describe, expect, it, vi } from "vitest";

type ThreadRow = { id: number; deleted_at: number | null; status: string } | undefined;
type ExistingRow = { id: number } | undefined;

const fixture: {
	thread: ThreadRow;
	existing: ExistingRow;
	featureFlag: boolean;
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
} = {
	thread: undefined,
	existing: undefined,
	featureFlag: true,
	session: null,
	profileRow: undefined,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(() => fixture.session),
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
			throw new CommunityError("E_FTS_INDEX_UNAVAILABLE", {
				detail: "community.enabled=false",
			});
		}
	}),
	readCommunityEnabledFromDb: vi.fn(() => fixture.featureFlag),
}));
vi.mock("@/lib/community/notifications", () => ({
	notifyReaction: vi.fn().mockResolvedValue(undefined),
}));

// DB mock — intercept each prepare() and route by SQL fragment.
function makeSqlite() {
	return {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM profile_users") && query.includes("is_moderator")) {
				return { get: () => fixture.profileRow };
			}
			if (
				query.startsWith("SELECT id, deleted_at, status FROM forum_threads") ||
				query.startsWith("SELECT id, deleted_at FROM forum_threads")
			) {
				return { get: () => fixture.thread };
			}
			if (query.startsWith("SELECT id FROM forum_thread_reactions")) {
				return { get: () => fixture.existing };
			}
			if (query.startsWith("DELETE FROM forum_thread_reactions")) {
				return { run: () => ({ changes: 1 }) };
			}
			if (query.startsWith("INSERT INTO forum_thread_reactions")) {
				return { run: () => ({ lastInsertRowid: 42 }) };
			}
			if (query.startsWith("UPDATE forum_threads SET reaction_count")) {
				return { run: () => ({ changes: 1 }) };
			}
			if (query.startsWith("SELECT emoji, COUNT(*)")) {
				return { all: () => [{ emoji: "interesse", c: 1 }] };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
		transaction: (fn: (...args: unknown[]) => unknown) => fn,
	};
}

vi.mock("@/lib/db", () => ({ sqlite: makeSqlite() }));

async function callPost(body: unknown) {
	const { POST } = await import("./route");
	// No Origin header — isValidOrigin() accepts null-origin (curl / server-to-server).
	const req = new Request("http://localhost/api/community/reactions", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("POST /api/community/reactions", () => {
	beforeEach(() => {
		vi.clearAllMocks();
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
		fixture.thread = { id: 10, deleted_at: null, status: "published" };
		fixture.existing = undefined;
		fixture.featureFlag = true;
	});

	it("toggle on: insert + active=true + counts", async () => {
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			emoji: "interesse",
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.ok).toBe(true);
		expect(body.active).toBe(true);
		expect(body.counts).toEqual({ interesse: 1 });
		const { notifyReaction } = await import("@/lib/community/notifications");
		expect(vi.mocked(notifyReaction)).toHaveBeenCalledTimes(1);
	});

	it("toggle off: als reactie al bestaat → active=false + geen notify", async () => {
		fixture.existing = { id: 99 };
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			emoji: "interesse",
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.active).toBe(false);
		const { notifyReaction } = await import("@/lib/community/notifications");
		expect(vi.mocked(notifyReaction)).not.toHaveBeenCalled();
	});

	it("invalid emoji → 422 E_INVALID_EMOJI", async () => {
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			emoji: "thumbsup",
		});
		expect(res.status).toBe(422);
		const body = await res.json();
		expect(body.error.code).toBe("E_INVALID_EMOJI");
	});

	it("feature-flag off → 503 (E_FTS_INDEX_UNAVAILABLE)", async () => {
		fixture.featureFlag = false;
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			emoji: "interesse",
		});
		expect(res.status).toBe(503);
	});

	it("rate-limit uitgeput → 429", async () => {
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValueOnce({ success: false, remaining: 0 });
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			emoji: "interesse",
		});
		expect(res.status).toBe(429);
		const body = await res.json();
		expect(body.error.code).toBe("E_FORUM_RATE_LIMIT");
	});

	it("thread deleted → 410 E_FORUM_THREAD_DELETED", async () => {
		fixture.thread = { id: 10, deleted_at: 123456789, status: "published" };
		const res = await callPost({
			targetType: "thread",
			targetId: 10,
			emoji: "interesse",
		});
		expect(res.status).toBe(410);
	});
});
