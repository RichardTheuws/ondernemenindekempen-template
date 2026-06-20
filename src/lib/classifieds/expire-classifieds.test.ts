import { beforeEach, describe, expect, it, vi } from "vitest";

interface ExpiringRow {
	id: number;
	expiry_notification_sent: number;
}
interface ExpiredRow {
	id: number;
}

const fixture: {
	gracePeriodDays: number;
	expiringRows: ExpiringRow[];
	expiredRows: ExpiredRow[];
	notifyExpiringFails: boolean;
	notifyExpiredFails: boolean;
	updateChanges: number; // changes returned by setExpired, simulate race-condition
	calls: { expiringSoonIds: number[]; expiredIds: number[]; markedIds: number[] };
} = {
	gracePeriodDays: 7,
	expiringRows: [],
	expiredRows: [],
	notifyExpiringFails: false,
	notifyExpiredFails: false,
	updateChanges: 1,
	calls: { expiringSoonIds: [], expiredIds: [], markedIds: [] },
};

vi.mock("@/lib/classifieds/feature-flag", () => ({
	readGracePeriodDays: vi.fn(() => fixture.gracePeriodDays),
	isClassifiedsEnabled: vi.fn(async () => true),
	assertClassifiedsEnabled: vi.fn(async () => {}),
}));

vi.mock("@/lib/community/notifications", () => ({
	notifyListingExpiringSoon: vi.fn(async (id: number) => {
		if (fixture.notifyExpiringFails) throw new Error("boom");
		fixture.calls.expiringSoonIds.push(id);
	}),
	notifyListingExpired: vi.fn(async (id: number) => {
		if (fixture.notifyExpiredFails) throw new Error("boom");
		fixture.calls.expiredIds.push(id);
	}),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("AND valid_until > ?") && query.includes("AND valid_until <= ?")) {
				return { all: () => fixture.expiringRows };
			}
			if (query.includes("AND valid_until < ?") && query.includes("SELECT id")) {
				return { all: () => fixture.expiredRows };
			}
			if (query.startsWith("UPDATE classifieds_listings SET expiry_notification_sent = 1")) {
				return {
					run: (id: number) => {
						fixture.calls.markedIds.push(id);
						return { changes: 1 };
					},
				};
			}
			if (query.startsWith("UPDATE classifieds_listings SET status = 'expired'")) {
				return { run: () => ({ changes: fixture.updateChanges }) };
			}
			throw new Error(`Unmocked: ${query}`);
		}),
	},
}));

describe("runExpireClassifieds", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		fixture.gracePeriodDays = 7;
		fixture.expiringRows = [];
		fixture.expiredRows = [];
		fixture.notifyExpiringFails = false;
		fixture.notifyExpiredFails = false;
		fixture.updateChanges = 1;
		fixture.calls = { expiringSoonIds: [], expiredIds: [], markedIds: [] };
	});

	it("returns zero-stats when nothing to do", async () => {
		const { runExpireClassifieds } = await import("../../../scripts/expire-classifieds");
		const stats = await runExpireClassifieds();
		expect(stats).toEqual({
			expiringSoon: 0,
			expired: 0,
			skippedAlreadyNotified: 0,
			errors: 0,
		});
	});

	it("sends expiring-soon notification once + marks flag", async () => {
		fixture.expiringRows = [{ id: 10, expiry_notification_sent: 0 }];
		const { runExpireClassifieds } = await import("../../../scripts/expire-classifieds");
		const stats = await runExpireClassifieds();
		expect(stats.expiringSoon).toBe(1);
		expect(fixture.calls.expiringSoonIds).toEqual([10]);
		expect(fixture.calls.markedIds).toEqual([10]);
	});

	it("skips listings already notified (idempotent)", async () => {
		fixture.expiringRows = [{ id: 10, expiry_notification_sent: 1 }];
		const { runExpireClassifieds } = await import("../../../scripts/expire-classifieds");
		const stats = await runExpireClassifieds();
		expect(stats.expiringSoon).toBe(0);
		expect(stats.skippedAlreadyNotified).toBe(1);
	});

	it("expires listings past grace-period and notifies author", async () => {
		fixture.expiredRows = [{ id: 77 }];
		const { runExpireClassifieds } = await import("../../../scripts/expire-classifieds");
		const stats = await runExpireClassifieds();
		expect(stats.expired).toBe(1);
		expect(fixture.calls.expiredIds).toEqual([77]);
	});

	it("counts errors when notify throws and keeps going", async () => {
		fixture.expiredRows = [{ id: 88 }, { id: 89 }];
		fixture.notifyExpiredFails = true;
		const { runExpireClassifieds } = await import("../../../scripts/expire-classifieds");
		const stats = await runExpireClassifieds();
		expect(stats.errors).toBeGreaterThanOrEqual(2);
	});

	it("respects grace-period via admin-setting", async () => {
		fixture.gracePeriodDays = 0; // immediate expiry
		fixture.expiredRows = [{ id: 100 }];
		const { runExpireClassifieds } = await import("../../../scripts/expire-classifieds");
		const stats = await runExpireClassifieds();
		expect(stats.expired).toBe(1);
	});
});
