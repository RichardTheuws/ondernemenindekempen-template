import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SITE_ORIGIN = "https://www.ondernemenindekempen.nl";

const validateSessionMock = vi.fn();
const state = {
	runs: [] as Array<{ sql: string; args: unknown[] }>,
};

const sqliteStub = {
	prepare: (sql: string) => ({
		get: () => undefined,
		all: () => [],
		run: (...args: unknown[]) => {
			state.runs.push({ sql, args });
			return { changes: 1, lastInsertRowid: 77 };
		},
	}),
};

vi.mock("@/lib/db", () => ({ sqlite: sqliteStub, db: {} }));
vi.mock("@/lib/auth", () => ({ validateSession: validateSessionMock }));

function buildReq(body: unknown, origin = SITE_ORIGIN) {
	return new Request(`${SITE_ORIGIN}/api/admin/roadmap`, {
		method: "POST",
		headers: { "content-type": "application/json", origin },
		body: JSON.stringify(body),
	});
}

describe("Admin roadmap auth-guard + validation", () => {
	beforeEach(() => {
		state.runs = [];
		validateSessionMock.mockReset();
		vi.clearAllMocks();
		vi.resetModules();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("GET rejects when not logged in", async () => {
		validateSessionMock.mockResolvedValue(null);
		const { GET } = await import("@/app/api/admin/roadmap/route");
		const res = await GET();
		expect(res.status).toBe(401);
	});

	it("GET succeeds when logged in", async () => {
		validateSessionMock.mockResolvedValue({ id: 1, username: "admin" });
		const { GET } = await import("@/app/api/admin/roadmap/route");
		const res = await GET();
		expect(res.status).toBe(200);
		const json = await res.json();
		expect(json.items).toEqual([]);
	});

	it("POST rejects CSRF (bad origin)", async () => {
		validateSessionMock.mockResolvedValue({ id: 1, username: "admin" });
		const { POST } = await import("@/app/api/admin/roadmap/route");
		const res = await POST(buildReq({ slug: "foo" }, "https://evil.example"));
		expect(res.status).toBe(403);
	});

	it("POST rejects unauthenticated", async () => {
		validateSessionMock.mockResolvedValue(null);
		const { POST } = await import("@/app/api/admin/roadmap/route");
		const res = await POST(buildReq({ slug: "foo" }));
		expect(res.status).toBe(401);
	});

	it("POST rejects invalid slug", async () => {
		validateSessionMock.mockResolvedValue({ id: 1, username: "admin" });
		const { POST } = await import("@/app/api/admin/roadmap/route");
		const res = await POST(
			buildReq({
				slug: "Invalid Slug With Spaces!",
				title: "t",
				description: "d",
				pillar: "platform",
				audience: "all",
				complexity: "M",
			}),
		);
		expect(res.status).toBe(400);
	});

	it("POST rejects invalid pillar", async () => {
		validateSessionMock.mockResolvedValue({ id: 1, username: "admin" });
		const { POST } = await import("@/app/api/admin/roadmap/route");
		const res = await POST(
			buildReq({
				slug: "valid-slug",
				title: "t",
				description: "d",
				pillar: "made-up",
				audience: "all",
				complexity: "M",
			}),
		);
		expect(res.status).toBe(400);
	});

	it("POST rejects title over 80 chars", async () => {
		validateSessionMock.mockResolvedValue({ id: 1, username: "admin" });
		const { POST } = await import("@/app/api/admin/roadmap/route");
		const res = await POST(
			buildReq({
				slug: "slug-x",
				title: "x".repeat(81),
				description: "d",
				pillar: "platform",
				audience: "all",
				complexity: "M",
			}),
		);
		expect(res.status).toBe(400);
	});

	it("POST creates a valid item", async () => {
		validateSessionMock.mockResolvedValue({ id: 1, username: "admin" });
		const { POST } = await import("@/app/api/admin/roadmap/route");
		const res = await POST(
			buildReq({
				slug: "new-feature",
				title: "Nieuwe feature",
				description: "Beschrijving",
				pillar: "platform",
				audience: "all",
				complexity: "M",
			}),
		);
		expect(res.status).toBe(201);
		const json = await res.json();
		expect(json.success).toBe(true);
		expect(json.id).toBe(77);
		const insertRun = state.runs.find((r) => /INSERT INTO roadmap_items/i.test(r.sql));
		expect(insertRun).toBeDefined();
	});
});
