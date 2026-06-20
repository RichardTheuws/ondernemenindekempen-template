import { beforeEach, describe, expect, it, vi } from "vitest";

const VALID_TOKEN = "a".repeat(64);
const SITE_ORIGIN = "https://www.ondernemenindekempen.nl";

const updateRun = vi.fn();
const updateWhere = vi.fn(() => ({ run: updateRun }));
const updateSet = vi.fn(() => ({ where: updateWhere }));
const selectGet = vi.fn();
const selectWhere = vi.fn(() => ({ get: selectGet }));
const selectFrom = vi.fn(() => ({ where: selectWhere }));

vi.mock("@/lib/db", () => ({
	db: {
		select: vi.fn(() => ({ from: selectFrom })),
		update: vi.fn(() => ({ set: updateSet })),
	},
}));
vi.mock("@/lib/db/schema", () => ({
	subscribers: { id: "id", confirmToken: "confirm_token" },
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 20 })),
}));
vi.mock("@/lib/notifications", () => ({
	notifyNewSubscriber: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (key: string) => (key === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("drizzle-orm", () => ({
	eq: vi.fn((_col, val) => ({ _eq: val })),
}));

describe("GET /api/nieuwsbrief/bevestigen", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		selectGet.mockReset();
		updateRun.mockReset();
	});

	it("activeert subscriber bij geldig token → redirect naar success", async () => {
		selectGet.mockReturnValue({
			id: 42,
			email: "test@example.nl",
			gemeente: "Eersel",
			createdAt: new Date(),
			confirmToken: VALID_TOKEN,
		});

		const { GET } = await import("@/app/api/nieuwsbrief/bevestigen/route");
		const res = await GET(
			new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${VALID_TOKEN}`),
		);

		expect(res.status).toBe(303);
		expect(res.headers.get("location")).toBe(
			`${SITE_ORIGIN}/nieuwsbrief/bevestigen?status=success`,
		);
		expect(updateSet).toHaveBeenCalledWith(
			expect.objectContaining({
				status: "active",
				confirmToken: null,
				confirmedAt: expect.any(Date),
			}),
		);
	});

	it("redirect naar error bij ongeldig tokenformaat", async () => {
		const { GET } = await import("@/app/api/nieuwsbrief/bevestigen/route");

		for (const badToken of ["", "short", "x".repeat(64), "A".repeat(63)]) {
			const res = await GET(
				new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${badToken}`),
			);
			expect(res.status).toBe(303);
			expect(res.headers.get("location")).toBe(
				`${SITE_ORIGIN}/nieuwsbrief/bevestigen?status=error`,
			);
		}
		expect(updateSet).not.toHaveBeenCalled();
	});

	it("redirect naar already wanneer token niet gevonden (single-use / onbekend)", async () => {
		selectGet.mockReturnValue(undefined);

		const { GET } = await import("@/app/api/nieuwsbrief/bevestigen/route");
		const res = await GET(
			new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${VALID_TOKEN}`),
		);

		expect(res.headers.get("location")).toBe(
			`${SITE_ORIGIN}/nieuwsbrief/bevestigen?status=already`,
		);
		expect(updateSet).not.toHaveBeenCalled();
	});

	it("redirect naar expired en wist stale token bij >30 dagen oud", async () => {
		const THIRTY_ONE_DAYS_AGO = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
		selectGet.mockReturnValue({
			id: 99,
			email: "old@example.nl",
			gemeente: null,
			createdAt: THIRTY_ONE_DAYS_AGO,
			confirmToken: VALID_TOKEN,
		});

		const { GET } = await import("@/app/api/nieuwsbrief/bevestigen/route");
		const res = await GET(
			new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${VALID_TOKEN}`),
		);

		expect(res.headers.get("location")).toBe(
			`${SITE_ORIGIN}/nieuwsbrief/bevestigen?status=expired`,
		);
		expect(updateSet).toHaveBeenCalledWith({ confirmToken: null });
		expect(updateSet).not.toHaveBeenCalledWith(expect.objectContaining({ status: "active" }));
	});

	it("redirect naar rate_limit wanneer de limiter trigger", async () => {
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValueOnce({ success: false, remaining: 0 } as never);

		const { GET } = await import("@/app/api/nieuwsbrief/bevestigen/route");
		const res = await GET(
			new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${VALID_TOKEN}`),
		);

		expect(res.headers.get("location")).toBe(
			`${SITE_ORIGIN}/nieuwsbrief/bevestigen?status=rate_limit`,
		);
		expect(selectFrom).not.toHaveBeenCalled();
	});

	it("notifyNewSubscriber wordt alleen bij success aangeroepen, niet bij expired/already", async () => {
		const { notifyNewSubscriber } = await import("@/lib/notifications");

		selectGet.mockReturnValueOnce(undefined);
		const { GET } = await import("@/app/api/nieuwsbrief/bevestigen/route");
		await GET(new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${VALID_TOKEN}`));
		expect(notifyNewSubscriber).not.toHaveBeenCalled();

		selectGet.mockReturnValueOnce({
			id: 1,
			email: "ok@example.nl",
			gemeente: null,
			createdAt: new Date(),
			confirmToken: VALID_TOKEN,
		});
		await GET(new Request(`${SITE_ORIGIN}/api/nieuwsbrief/bevestigen?token=${VALID_TOKEN}`));
		expect(notifyNewSubscriber).toHaveBeenCalledTimes(1);
	});
});
