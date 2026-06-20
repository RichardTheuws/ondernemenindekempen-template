/**
 * End-to-end logica van de VERENIGING-claim-flow (audit-item #3).
 *
 * Draait de ECHTE server-actions (submitClaimAction + approve/reject/revoke)
 * tegen een in-memory SQLite via de echte Drizzle-laag — alleen auth, e-mail,
 * notificaties en next/navigation|cache zijn gemockt. Bewijst dat het
 * `entityType: "association"`-pad volledig werkt en beschermt tegen een
 * regressie waarbij iemand per ongeluk een tak bedrijf-only maakt.
 *
 * Was nooit eerder gedekt (0 association-claims op productie, 0 tests).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const NOW = 1_777_000_000;

// In-memory DB + muteerbare sessie-state, vóór de mocks beschikbaar.
const H = await vi.hoisted(async () => {
	const Database = (await import("better-sqlite3")).default;
	const { drizzle } = await import("drizzle-orm/better-sqlite3");
	const sqlite = new Database(":memory:");
	sqlite.pragma("foreign_keys = OFF");
	sqlite.exec(`
		CREATE TABLE profile_users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, email TEXT, phone TEXT);
		CREATE TABLE associations (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, section TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', claimed_by INTEGER, updated_at INTEGER);
		CREATE TABLE businesses (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', claimed_by INTEGER, updated_at INTEGER);
		CREATE TABLE gemeenten (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, status TEXT, claimed_by INTEGER, updated_at INTEGER);
		CREATE TABLE claims (
			id INTEGER PRIMARY KEY AUTOINCREMENT, entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL,
			claimant_id INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', verification_method TEXT,
			verification_token TEXT, verification_data TEXT, admin_notes TEXT, requested_at INTEGER NOT NULL,
			verified_at INTEGER, decided_at INTEGER, decided_by INTEGER, management_type TEXT DEFAULT 'owner',
			client_email TEXT, client_notified_at INTEGER, client_objection INTEGER DEFAULT 0
		);
		CREATE TABLE conversations (id INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT, participant_one INTEGER, participant_two INTEGER, is_admin_thread INTEGER, last_message_at INTEGER, status TEXT, created_at INTEGER);
		CREATE TABLE conversation_messages (id INTEGER PRIMARY KEY AUTOINCREMENT, conversation_id INTEGER, sender_id INTEGER, body TEXT, created_at INTEGER);
	`);
	return {
		sqlite,
		db: drizzle(sqlite),
		state: {
			profileSession: null as { id: number; name: string; phone: string } | null,
			adminSession: null as { id: number } | null,
		},
	};
});

vi.mock("@/lib/db", () => ({ db: H.db, sqlite: H.sqlite }));
vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: async () => H.state.profileSession,
}));
vi.mock("@/lib/auth", () => ({ validateSession: async () => H.state.adminSession }));
vi.mock("@/lib/notifications", () => ({ notifyNewClaim: vi.fn(async () => {}) }));
vi.mock("@/lib/email", () => ({
	sendClaimApprovedEmail: vi.fn(async () => {}),
	sendClaimRejectedEmail: vi.fn(async () => {}),
	sendAgencyNotificationEmail: vi.fn(async () => {}),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
	redirect: (url: string) => {
		throw new Error(`REDIRECT:${url}`);
	},
}));

// Dynamisch importeren zodat de @/lib/db-mock al opgelost is wanneer de actions laden.
const { approveClaim, rejectClaim, revokeClaim } = await import("../actions");
const { submitClaimAction } = await import("@/app/(public)/profiel-claimen/zoeken/actions");

function associationFormData(overrides: Record<string, string> = {}): FormData {
	const fd = new FormData();
	fd.set("entityType", "association");
	fd.set("entityId", "1");
	fd.set("managementType", "owner");
	for (const [k, v] of Object.entries(overrides)) fd.set(k, v);
	return fd;
}

const insertClaim = (status: string, claimantId: number, entityId = 1): number => {
	const r = H.sqlite
		.prepare(
			"INSERT INTO claims (entity_type, entity_id, claimant_id, status, requested_at) VALUES ('association', ?, ?, ?, ?)",
		)
		.run(entityId, claimantId, status, NOW);
	return Number(r.lastInsertRowid);
};

describe("vereniging-claim-flow", () => {
	beforeEach(() => {
		H.sqlite.exec(
			"DELETE FROM claims; DELETE FROM conversations; DELETE FROM conversation_messages; DELETE FROM associations; DELETE FROM profile_users;",
		);
		H.sqlite
			.prepare(
				"INSERT INTO profile_users (id, name, email, phone) VALUES (1, 'Test Bestuur', 'bestuur@x.nl', '0600000000')",
			)
			.run();
		H.sqlite
			.prepare(
				"INSERT INTO profile_users (id, name, email, phone) VALUES (2, 'Andere Claimer', 'ander@x.nl', '0611111111')",
			)
			.run();
		H.sqlite
			.prepare(
				"INSERT INTO associations (id, slug, name, section, status) VALUES (1, 'boc', 'BOC', 'lokaal-nl', 'active')",
			)
			.run();
		H.state.profileSession = { id: 1, name: "Test Bestuur", phone: "0600000000" };
		H.state.adminSession = { id: 1 };
	});

	it("submit: maakt een pending vereniging-claim aan (owner)", async () => {
		await expect(submitClaimAction(null, associationFormData())).rejects.toThrow(
			"REDIRECT:/profiel?claim=ingediend",
		);
		const row = H.sqlite
			.prepare("SELECT * FROM claims WHERE entity_type='association' AND entity_id=1")
			.get() as { status: string; claimant_id: number; management_type: string };
		expect(row.status).toBe("pending");
		expect(row.claimant_id).toBe(1);
		expect(row.management_type).toBe("owner");
	});

	it("submit: blokkeert als de vereniging al goedgekeurd geclaimd is", async () => {
		insertClaim("approved", 2);
		const res = await submitClaimAction(null, associationFormData());
		expect(res?.error).toMatch(/al geclaimd/i);
	});

	it("submit: blokkeert een tweede lopende claim van dezelfde gebruiker", async () => {
		insertClaim("pending", 1);
		const res = await submitClaimAction(null, associationFormData());
		expect(res?.error).toMatch(/lopende claim/i);
	});

	it("submit: bewaart client_email bij manager-claim", async () => {
		await expect(
			submitClaimAction(
				null,
				associationFormData({ managementType: "manager", clientEmail: "klant@vereniging.nl" }),
			),
		).rejects.toThrow("REDIRECT:");
		const row = H.sqlite
			.prepare("SELECT management_type, client_email FROM claims WHERE entity_id=1")
			.get() as { management_type: string; client_email: string };
		expect(row.management_type).toBe("manager");
		expect(row.client_email).toBe("klant@vereniging.nl");
	});

	it("approve: zet de vereniging-claim op approved én vult associations.claimed_by", async () => {
		const claimId = insertClaim("pending", 1);
		const res = await approveClaim(claimId);
		expect(res.error).toBeUndefined();

		const claim = H.sqlite.prepare("SELECT status FROM claims WHERE id=?").get(claimId) as {
			status: string;
		};
		expect(claim.status).toBe("approved");

		const assoc = H.sqlite.prepare("SELECT claimed_by FROM associations WHERE id=1").get() as {
			claimed_by: number | null;
		};
		expect(assoc.claimed_by).toBe(1);

		// Detail-pagina CTA-gating: een approved claim moet vindbaar zijn → CTA verdwijnt.
		const approved = H.sqlite
			.prepare(
				"SELECT id FROM claims WHERE entity_type='association' AND entity_id=1 AND status='approved'",
			)
			.get();
		expect(approved).toBeTruthy();
	});

	it("revoke: wist associations.claimed_by en zet de claim op revoked", async () => {
		const claimId = insertClaim("approved", 1);
		H.sqlite.prepare("UPDATE associations SET claimed_by=1 WHERE id=1").run();

		const res = await revokeClaim(claimId);
		expect(res.error).toBeUndefined();

		const claim = H.sqlite.prepare("SELECT status FROM claims WHERE id=?").get(claimId) as {
			status: string;
		};
		expect(claim.status).toBe("revoked");
		const assoc = H.sqlite.prepare("SELECT claimed_by FROM associations WHERE id=1").get() as {
			claimed_by: number | null;
		};
		expect(assoc.claimed_by).toBeNull();
	});

	it("reject: zet de claim op rejected en laat claimed_by ongemoeid (null)", async () => {
		const claimId = insertClaim("pending", 1);
		const res = await rejectClaim(claimId);
		expect(res.error).toBeUndefined();

		const claim = H.sqlite.prepare("SELECT status FROM claims WHERE id=?").get(claimId) as {
			status: string;
		};
		expect(claim.status).toBe("rejected");
		const assoc = H.sqlite.prepare("SELECT claimed_by FROM associations WHERE id=1").get() as {
			claimed_by: number | null;
		};
		expect(assoc.claimed_by).toBeNull();
	});
});
