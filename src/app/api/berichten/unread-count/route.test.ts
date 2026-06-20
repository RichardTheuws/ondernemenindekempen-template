import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (key: string) => (key === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn(() => ({ get: vi.fn(() => ({ count: 5 })) })),
	},
}));

describe("GET /api/berichten/unread-count contract", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("retourneert { unreadCount } voor geauthenticeerde gebruiker (niet { count })", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 1,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValue({ success: true, remaining: 100 } as never);

		const { GET } = await import("@/app/api/berichten/unread-count/route");
		const res = await GET();
		const body = await res.json();

		expect(body).toHaveProperty("unreadCount");
		expect(body.unreadCount).toBe(5);
		// Regression guard: the legacy key `count` moet niet terugkomen
		// (unread-badge.tsx leest data.unreadCount — zie commit 7bbde5d+)
		expect(body).not.toHaveProperty("count");
	});

	it("retourneert 401 zonder sessie", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue(null);

		const { GET } = await import("@/app/api/berichten/unread-count/route");
		const res = await GET();

		expect(res.status).toBe(401);
	});

	it("retourneert 429 bij rate-limit-overschrijding", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 1,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValue({ success: false, remaining: 0 } as never);

		const { GET } = await import("@/app/api/berichten/unread-count/route");
		const res = await GET();

		expect(res.status).toBe(429);
	});
});
