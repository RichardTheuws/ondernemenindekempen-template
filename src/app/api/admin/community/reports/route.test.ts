import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	reportRows: Array<Record<string, unknown>>;
	total: number;
} = {
	session: null,
	profileRow: undefined,
	reportRows: [],
	total: 0,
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
			if (query.startsWith("SELECT r.id, r.reporter_id")) {
				return { all: () => fixture.reportRows };
			}
			if (query.startsWith("SELECT COUNT(*) as n FROM content_reports WHERE status")) {
				return { get: () => ({ n: fixture.total }) };
			}
			if (query.startsWith("SELECT COUNT(*) as n FROM content_reports")) {
				return { get: () => ({ n: 1 }) };
			}
			if (query.includes("FROM forum_threads t") && query.includes("category_slug")) {
				return {
					get: () => ({ title: "t", body: "b", slug: "thread-slug", category_slug: "algemeen" }),
				};
			}
			if (query.includes("SELECT u.name AS author_name") && query.includes("forum_threads")) {
				return { get: () => ({ author_name: "Bob" }) };
			}
			if (query.includes("SELECT u.name AS author_name")) {
				return { get: () => null };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
	},
}));

async function callGet(search = "") {
	const { GET } = await import("./route");
	const req = new Request(`http://localhost/api/admin/community/reports${search}`);
	return GET(req);
}

function asMod() {
	fixture.session = { id: 5, name: "Mod", phone: "+31611111111" };
	fixture.profileRow = {
		id: 5,
		name: "Mod",
		phone: "+31611111111",
		email: "mod@x.nl",
		status: "active",
		country_code: "nl",
		trust_level: 3,
		is_moderator: 1,
	};
}

function asRegular() {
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

describe("GET /api/admin/community/reports", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.reportRows = [];
		fixture.total = 0;
	});

	it("403 wanneer niet ingelogd", async () => {
		fixture.session = null;
		const res = await callGet();
		expect(res.status).toBe(401);
	});

	it("403 wanneer user geen moderator", async () => {
		asRegular();
		const res = await callGet();
		expect(res.status).toBe(403);
		const body = await res.json();
		expect(body.error.code).toBe("E_TRUST_LEVEL_TOO_LOW");
	});

	it("moderator ziet queue — paginated response", async () => {
		asMod();
		fixture.reportRows = [
			{
				id: 1,
				reporter_id: 2,
				target_type: "thread",
				target_id: 10,
				reason: "spam",
				details: null,
				status: "open",
				resolved_by: null,
				resolved_at: null,
				resolution_notes: null,
				created_at: 1,
				reporter_name: "Bob",
			},
		];
		fixture.total = 1;
		const res = await callGet();
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.reports).toHaveLength(1);
		expect(body.reports[0].report.reason).toBe("spam");
		expect(body.reports[0].targetSnapshot.type).toBe("thread");
		expect(body.pagination.total).toBe(1);
	});
});
