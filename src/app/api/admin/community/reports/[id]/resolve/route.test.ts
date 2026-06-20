import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	report: Record<string, unknown> | undefined;
	logEntryId: number;
	updatedReport: Record<string, unknown> | undefined;
} = {
	session: null,
	profileRow: undefined,
	report: undefined,
	logEntryId: 555,
	updatedReport: undefined,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(async () => fixture.session),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/community/notifications", () => ({
	notifyReportResolved: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM profile_users") && query.includes("is_moderator")) {
				return { get: () => fixture.profileRow };
			}
			if (
				query.includes("FROM content_reports WHERE id") &&
				query.includes("SELECT id, reporter_id")
			) {
				// Return pre-update record while fixture.updatedReport is still unset
				// (first call), then the post-update record on the second call.
				return {
					get: () => (fixture.updatedReport !== undefined ? fixture.updatedReport : fixture.report),
				};
			}
			if (query.startsWith("UPDATE content_reports")) {
				return {
					run: (...args: unknown[]) => {
						if (fixture.report) {
							fixture.updatedReport = {
								...fixture.report,
								status: args[0],
								resolved_by: args[1],
								resolved_at: args[2],
								resolution_notes: args[3],
							};
						}
						return { changes: 1 };
					},
				};
			}
			if (query.startsWith("UPDATE forum_threads")) {
				return { run: () => ({ changes: 1 }) };
			}
			if (query.startsWith("INSERT INTO moderation_log")) {
				return { run: () => ({ lastInsertRowid: fixture.logEntryId }) };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
		transaction: (fn: (...args: unknown[]) => unknown) => fn,
	},
}));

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

async function callPost(id: string, body: unknown) {
	const { POST } = await import("./route");
	const req = new Request(`http://localhost/api/admin/community/reports/${id}/resolve`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return POST(req, { params: Promise.resolve({ id }) });
}

describe("POST /api/admin/community/reports/[id]/resolve", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.report = {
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
		};
		fixture.updatedReport = undefined;
	});

	it("403 voor non-mod", async () => {
		asRegular();
		const res = await callPost("1", {
			resolution: "resolved_hidden",
			action: "hide",
			publicReason: "Verborgen wegens spam",
		});
		expect(res.status).toBe(403);
	});

	it("resolve → update report + log-entry + notify", async () => {
		asMod();
		const res = await callPost("1", {
			resolution: "resolved_hidden",
			action: "hide",
			publicReason: "Verborgen wegens spam",
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.ok).toBe(true);
		expect(body.report.status).toBe("resolved_hidden");
		expect(body.logEntryId).toBe(555);
		const { notifyReportResolved } = await import("@/lib/community/notifications");
		expect(vi.mocked(notifyReportResolved)).toHaveBeenCalledWith(1, 5);
	});

	it("dismissed + no_action zonder publicReason → toegestaan", async () => {
		asMod();
		const res = await callPost("1", {
			resolution: "dismissed",
			action: "no_action",
		});
		expect(res.status).toBe(200);
	});

	it("invalid resolution → 422", async () => {
		asMod();
		const res = await callPost("1", {
			resolution: "bogus",
			action: "hide",
		});
		expect(res.status).toBe(422);
	});

	it("report niet gevonden → 422", async () => {
		asMod();
		fixture.report = undefined;
		const res = await callPost("999", {
			resolution: "resolved_ok",
			action: "no_action",
			publicReason: "geen actie",
		});
		expect(res.status).toBe(422);
	});

	it("al geresolved → 409 E_REPORT_DUPLICATE (idempotency-guard)", async () => {
		asMod();
		fixture.report = { ...fixture.report, status: "resolved_ok" };
		const res = await callPost("1", {
			resolution: "resolved_ok",
			action: "no_action",
			publicReason: "geen actie",
		});
		expect(res.status).toBe(409);
	});
});
