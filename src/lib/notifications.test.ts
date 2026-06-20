import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("sendTelegramToChat + sendTelegram wrapper", () => {
	beforeEach(() => {
		vi.resetModules();
		process.env.TELEGRAM_BOT_TOKEN = "test-bot-token";
		process.env.TELEGRAM_CHAT_ID = "999-admin";
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("sendTelegramToChat stuurt naar de opgegeven chat_id met correcte body", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			json: async () => ({ result: { message_id: 42 } }),
		});
		vi.stubGlobal("fetch", fetchMock);

		const { sendTelegramToChat } = await import("./notifications");
		const msgId = await sendTelegramToChat(12345, "hallo", { inline_keyboard: [[]] });

		expect(msgId).toBe(42);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0];
		expect(url).toContain("/bottest-bot-token/sendMessage");
		const body = JSON.parse((init as RequestInit).body as string);
		expect(body.chat_id).toBe(12345);
		expect(body.text).toBe("hallo");
		expect(body.parse_mode).toBe("HTML");
		expect(body.reply_markup).toEqual({ inline_keyboard: [[]] });
	});

	it("sendTelegramToChat werkt ook zonder replyMarkup", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			json: async () => ({ result: { message_id: 7 } }),
		});
		vi.stubGlobal("fetch", fetchMock);

		const { sendTelegramToChat } = await import("./notifications");
		await sendTelegramToChat(999, "bericht");

		const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
		expect(body.reply_markup).toBeUndefined();
	});

	it("sendTelegramToChat no-ops zonder bot token", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		process.env.TELEGRAM_BOT_TOKEN = "";

		const { sendTelegramToChat } = await import("./notifications");
		const msgId = await sendTelegramToChat(1, "hi");

		expect(msgId).toBeUndefined();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("sendTelegram (admin-wrapper) vult TELEGRAM_CHAT_ID in als chat_id", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			json: async () => ({ result: { message_id: 1 } }),
		});
		vi.stubGlobal("fetch", fetchMock);

		// Trigger send via een publieke notify-functie (notifyBusinessDeletion
		// is de kortste die door sendTelegram gaat zonder db-calls).
		const { notifyBusinessDeletion } = await import("./notifications");
		await notifyBusinessDeletion({ businessName: "Test B.V.", userName: "Richard" });

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
		expect(body.chat_id).toBe("999-admin");
		expect(body.text).toContain("Test B.V.");
	});

	it("sendTelegram no-ops als admin chat_id niet gezet is", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		process.env.TELEGRAM_CHAT_ID = "";

		const { notifyBusinessDeletion } = await import("./notifications");
		await notifyBusinessDeletion({ businessName: "X", userName: "Y" });

		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("notifyUserOfNewMessage", () => {
	beforeEach(() => {
		vi.resetModules();
		process.env.TELEGRAM_BOT_TOKEN = "test-bot-token";
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.doUnmock("@/lib/db");
	});

	it("stuurt Telegram naar gekoppelde user met juiste keyboard", async () => {
		const fetchMock = vi.fn().mockResolvedValue({
			json: async () => ({ result: { message_id: 1 } }),
		});
		vi.stubGlobal("fetch", fetchMock);

		vi.doMock("@/lib/db", () => ({
			sqlite: {
				prepare: vi.fn(() => ({
					get: vi.fn(() => ({ telegram_chat_id: 98765 })),
				})),
			},
			db: {},
		}));

		const { notifyUserOfNewMessage } = await import("./notifications");
		await notifyUserOfNewMessage({
			recipientUserId: 42,
			senderName: "Alice",
			subject: "Hallo",
			bodyPreview: "Kort voorbeeld",
			conversationId: 99,
		});

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const body = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
		expect(body.chat_id).toBe(98765);
		expect(body.text).toContain("Alice");
		expect(body.text).toContain("Hallo");
		expect(body.reply_markup.inline_keyboard[0][0]).toEqual({
			text: "Beantwoorden",
			callback_data: "user_msg_reply:99",
		});
		expect(body.reply_markup.inline_keyboard[1][0].url).toContain("/profiel/berichten/99");
	});

	it("no-op als user geen Telegram-koppeling heeft", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		vi.doMock("@/lib/db", () => ({
			sqlite: {
				prepare: vi.fn(() => ({ get: vi.fn(() => undefined) })),
			},
			db: {},
		}));

		const { notifyUserOfNewMessage } = await import("./notifications");
		await notifyUserOfNewMessage({
			recipientUserId: 42,
			senderName: "X",
			subject: "Y",
			bodyPreview: "Z",
			conversationId: 1,
		});

		expect(fetchMock).not.toHaveBeenCalled();
	});
});
