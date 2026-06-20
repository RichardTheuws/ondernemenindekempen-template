import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/profile-auth", () => ({ validateProfileSession: vi.fn() }));
vi.mock("@/lib/telegram-link", () => ({ unlinkTelegram: vi.fn() }));

function makeRequest() {
	return new Request("http://localhost/api/profiel/telegram/unlink", { method: "DELETE" });
}

describe("DELETE /api/profiel/telegram/unlink", () => {
	beforeEach(() => vi.clearAllMocks());

	it("retourneert 401 zonder sessie", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue(null);

		const { DELETE } = await import("./route");
		const res = await DELETE(makeRequest());
		expect(res.status).toBe(401);
	});

	it("verwijdert koppeling bij succes", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 7,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { unlinkTelegram } = await import("@/lib/telegram-link");
		vi.mocked(unlinkTelegram).mockReturnValue(true);

		const { DELETE } = await import("./route");
		const res = await DELETE(makeRequest());
		const body = await res.json();

		expect(res.status).toBe(200);
		expect(body).toEqual({ success: true, hadLink: true });
		expect(vi.mocked(unlinkTelegram)).toHaveBeenCalledWith(7);
	});

	it("retourneert hadLink:false als er geen koppeling was", async () => {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 7,
			email: "x@y.nl",
			name: "X",
		} as never);
		const { unlinkTelegram } = await import("@/lib/telegram-link");
		vi.mocked(unlinkTelegram).mockReturnValue(false);

		const { DELETE } = await import("./route");
		const res = await DELETE(makeRequest());
		const body = await res.json();

		expect(res.status).toBe(200);
		expect(body.hadLink).toBe(false);
	});
});
