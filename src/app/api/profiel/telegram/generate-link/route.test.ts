import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/profile-auth", () => ({ validateProfileSession: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/telegram-link", () => ({
	generateLinkToken: vi.fn(),
	getTelegramLink: vi.fn(),
}));

function makeRequest() {
	return new Request("http://localhost/api/profiel/telegram/generate-link", {
		method: "POST",
		headers: { "content-type": "application/json" },
	});
}

describe("POST /api/profiel/telegram/generate-link", () => {
	beforeEach(async () => {
		vi.clearAllMocks();
		process.env.TELEGRAM_BOT_USERNAME = "ondernemenindekempen_bot";
	});

	it("retourneert 401 zonder sessie", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue(null);

		const { POST } = await import("./route");
		const res = await POST(makeRequest());
		expect(res.status).toBe(401);
	});

	it("retourneert URL met token bij succes", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 42,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { generateLinkToken, getTelegramLink } = await import("@/lib/telegram-link");
		vi.mocked(getTelegramLink).mockReturnValue(null);
		vi.mocked(generateLinkToken).mockReturnValue("abc123");

		const { POST } = await import("./route");
		const res = await POST(makeRequest());
		const body = await res.json();

		expect(res.status).toBe(200);
		expect(body.token).toBe("abc123");
		expect(body.url).toBe("https://t.me/ondernemenindekempen_bot?start=link_abc123");
		expect(vi.mocked(generateLinkToken)).toHaveBeenCalledWith(42);
	});

	it("retourneert 409 als account al gekoppeld is", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 42,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { getTelegramLink, generateLinkToken } = await import("@/lib/telegram-link");
		vi.mocked(getTelegramLink).mockReturnValue({
			profileUserId: 42,
			telegramChatId: 123,
			telegramUsername: null,
			linkedAt: 0,
		});

		const { POST } = await import("./route");
		const res = await POST(makeRequest());

		expect(res.status).toBe(409);
		expect(vi.mocked(generateLinkToken)).not.toHaveBeenCalled();
	});

	it("retourneert 429 bij rate-limit overschrijding", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 42,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { rateLimit } = await import("@/lib/rate-limit");
		vi.mocked(rateLimit).mockReturnValue({ success: false, remaining: 0 } as never);

		const { POST } = await import("./route");
		const res = await POST(makeRequest());
		expect(res.status).toBe(429);
	});
});
