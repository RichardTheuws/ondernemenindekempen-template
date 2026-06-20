import { beforeEach, describe, expect, it, vi } from "vitest";

type ThreadMatch = Record<string, unknown>;
type CommentMatch = Record<string, unknown>;

const fixture: {
	featureFlag: boolean;
	threadMatches: ThreadMatch[];
	threadCount: number;
	commentMatches: CommentMatch[];
	commentCount: number;
	parentThreads: ThreadMatch[];
	lastMatchArg: string | null;
} = {
	featureFlag: true,
	threadMatches: [],
	threadCount: 0,
	commentMatches: [],
	commentCount: 0,
	parentThreads: [],
	lastMatchArg: null,
};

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
// Sprint 3 — search now also reads classifieds flag. Default OFF in tests so
// the existing thread+comment assertions stay deterministic; the new listings
// branch is covered by its own test-file.
vi.mock("@/lib/classifieds/feature-flag", () => ({
	isClassifiedsEnabled: vi.fn(async () => false),
	assertClassifiedsEnabled: vi.fn(async () => {}),
	readClassifiedsEnabledFromDb: vi.fn(() => false),
	readGracePeriodDays: vi.fn(() => 7),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM forum_threads_fts") && query.includes("SELECT t.id")) {
				return {
					all: (...args: unknown[]) => {
						fixture.lastMatchArg = args[0] as string;
						return fixture.threadMatches;
					},
				};
			}
			if (query.includes("FROM forum_threads_fts") && query.includes("COUNT(*)")) {
				return { get: () => ({ n: fixture.threadCount }) };
			}
			if (query.includes("FROM forum_comments_fts") && query.includes("SELECT c.id")) {
				return { all: () => fixture.commentMatches };
			}
			if (query.includes("FROM forum_comments_fts") && query.includes("COUNT(*)")) {
				return { get: () => ({ n: fixture.commentCount }) };
			}
			if (
				query.includes("FROM forum_threads t") &&
				query.includes("JOIN profile_users u") &&
				query.includes("IN")
			) {
				return { all: () => fixture.parentThreads };
			}
			if (query.includes("SELECT emoji, COUNT(*)")) {
				return { all: () => [] };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
	},
}));

async function callPost(body: unknown) {
	const { POST } = await import("./route");
	const req = new Request("http://localhost/api/community/search", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req);
}

function makeThreadRow(id = 1): ThreadMatch {
	return {
		id,
		slug: `thread-${id}`,
		category_id: 3,
		title: "Hoi",
		body: "Uitgebreide tekst over BTW",
		status: "published",
		is_pinned: 0,
		is_locked: 0,
		is_anonymous: 0,
		country: "nl",
		view_count: 0,
		comment_count: 0,
		reaction_count: 0,
		last_activity_at: 1,
		created_at: 1,
		author_id: 1,
		author_name: "Alice",
		category_slug: "bouw",
		category_name: "Bouw",
		snippet: "…<mark>BTW</mark>…",
	};
}

describe("POST /api/community/search", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.featureFlag = true;
		fixture.threadMatches = [];
		fixture.threadCount = 0;
		fixture.commentMatches = [];
		fixture.commentCount = 0;
		fixture.parentThreads = [];
		fixture.lastMatchArg = null;
	});

	it("returns thread hits with snippet", async () => {
		fixture.threadMatches = [makeThreadRow(11)];
		fixture.threadCount = 1;
		const res = await callPost({ q: "BTW" });
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.results).toHaveLength(1);
		expect(body.results[0].type).toBe("thread");
		expect(body.results[0].snippet).toContain("<mark>BTW</mark>");
	});

	it("returns comment hits + parent-thread joined", async () => {
		fixture.commentMatches = [
			{
				id: 201,
				thread_id: 11,
				author_id: 2,
				parent_comment_id: null,
				body: "BTW OSS vraag",
				body_html: "<p>BTW OSS vraag</p>",
				status: "published",
				is_anonymous: 0,
				reaction_count: 0,
				created_at: 1,
				edited_at: null,
				deleted_at: null,
				author_name: "Bob",
				snippet: "…<mark>BTW</mark>…",
			},
		];
		fixture.commentCount = 1;
		fixture.parentThreads = [makeThreadRow(11)];
		const res = await callPost({ q: "BTW", types: ["comment"] });
		expect(res.status).toBe(200);
		const body = await res.json();
		// thread-scope was not requested → only comments
		const types = body.results.map((r: { type: string }) => r.type);
		expect(types).toContain("comment");
		expect(types).not.toContain("thread");
	});

	it("escapes FTS5 special chars — wraps in double quotes", async () => {
		fixture.threadCount = 0;
		await callPost({ q: 'evil" OR "*' });
		expect(fixture.lastMatchArg).toBeDefined();
		// Internal " moet verdubbeld zijn; volledige expressie omwikkeld in "...".
		expect(fixture.lastMatchArg).toMatch(/^".+"$/);
		expect(fixture.lastMatchArg).toContain('""');
	});

	it("empty results → returns [] + pagination.total=0", async () => {
		const res = await callPost({ q: "geen-match" });
		const body = await res.json();
		expect(body.results).toEqual([]);
		expect(body.pagination.total).toBe(0);
	});

	it("feature-flag off → still returns thread previews (no comments)", async () => {
		fixture.featureFlag = false;
		fixture.threadMatches = [makeThreadRow(11)];
		fixture.threadCount = 1;
		fixture.commentMatches = [{ id: 42 }];
		fixture.commentCount = 99;
		const res = await callPost({ q: "test" });
		expect(res.status).toBe(200);
		const body = await res.json();
		const types = body.results.map((r: { type: string }) => r.type);
		expect(types).toEqual(["thread"]);
		// comment count must NOT be added when the flag is off.
		expect(body.pagination.total).toBe(1);
	});

	it("validates min query length (< 2 chars) → 422", async () => {
		const res = await callPost({ q: "x" });
		expect(res.status).toBe(422);
	});
});
