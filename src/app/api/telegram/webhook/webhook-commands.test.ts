import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Minimale in-memory schema voor de handlers die we hier raken.
const memdb = new Database(":memory:");
memdb.exec(`
	CREATE TABLE telegram_links (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		profile_user_id INTEGER NOT NULL UNIQUE,
		telegram_chat_id INTEGER NOT NULL,
		telegram_username TEXT,
		linked_at INTEGER NOT NULL
	);
	CREATE TABLE telegram_link_tokens (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		profile_user_id INTEGER NOT NULL,
		token TEXT NOT NULL UNIQUE,
		expires_at INTEGER NOT NULL,
		used_at INTEGER,
		created_at INTEGER NOT NULL
	);
`);

vi.mock("@/lib/db", () => ({ sqlite: memdb, db: {} }));

// Mute alle side-effect imports die webhook/route.ts doet — we willen
// alleen de bot-command-flow testen.
vi.mock("@/lib/email", () => ({
	sendAgencyNotificationEmail: vi.fn(),
	sendClaimApprovedEmail: vi.fn(),
	sendClaimRejectedEmail: vi.fn(),
	sendEmail: vi.fn(),
}));
vi.mock("@/lib/email/templates", () => ({ wrapTemplate: (s: string) => s }));
vi.mock("@/lib/db/search", () => ({ rebuildFts: vi.fn() }));
vi.mock("@/lib/entity-utils", () => ({ getEntityName: () => "Entity" }));
vi.mock("@/lib/feeds/gemeente-detector", () => ({ detectGemeente: () => null }));
vi.mock("@/lib/text-utils", () => ({ generateSlug: (s: string) => s }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const sendTelegramMock = vi.fn().mockResolvedValue(undefined);
const sendTelegramToChatMock = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/notifications", () => ({
	sendTelegram: sendTelegramMock,
	sendTelegramToChat: sendTelegramToChatMock,
	answerCallbackQuery: vi.fn(),
	editMessageText: vi.fn(),
	escapeHtml: (s: string) => s,
	buildStatsMessage: () => "stats",
	buildPendingMessage: () => "pending",
}));

async function post(body: unknown) {
	const { POST } = await import("./route");
	const req = new Request("http://localhost/api/telegram/webhook", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			"x-telegram-bot-api-secret-token": "test-secret",
		},
		body: JSON.stringify(body),
	});
	return POST(req);
}

describe("Telegram webhook — bot commands", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		memdb.exec("DELETE FROM telegram_links; DELETE FROM telegram_link_tokens;");
		process.env.TELEGRAM_WEBHOOK_SECRET = "test-secret";
		process.env.TELEGRAM_CHAT_ID = "999"; // admin chat
	});

	afterEach(() => {
		vi.resetModules();
	});

	it("/start link_<valid-token> koppelt de user en bevestigt", async () => {
		const { generateLinkToken } = await import("@/lib/telegram-link");
		const token = generateLinkToken(77);

		const res = await post({
			message: {
				text: `/start link_${token}`,
				chat: { id: 12345 },
				from: { username: "alice" },
			},
		});

		expect(res.status).toBe(200);

		const link = memdb.prepare("SELECT * FROM telegram_links WHERE profile_user_id = 77").get() as
			| { telegram_chat_id: number; telegram_username: string }
			| undefined;
		expect(link?.telegram_chat_id).toBe(12345);
		expect(link?.telegram_username).toBe("alice");

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(12345, expect.stringContaining("Welkom"));
		// Welkomstbericht bevat uitleg van wat de koppeling doet
		expect(sendTelegramToChatMock).toHaveBeenCalledWith(
			12345,
			expect.stringContaining("/berichten"),
		);
	});

	it("/start link_<onbekend> meldt verlopen/gebruikt", async () => {
		await post({
			message: {
				text: "/start link_deadbeef",
				chat: { id: 12345 },
				from: {},
			},
		});

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(
			12345,
			expect.stringContaining("verlopen of al gebruikt"),
		);

		const count = memdb.prepare("SELECT count(*) as c FROM telegram_links").get() as { c: number };
		expect(count.c).toBe(0);
	});

	it("/start link_<reeds-gebruikt> wordt ook geweigerd", async () => {
		const { generateLinkToken, validateAndUseLinkToken } = await import("@/lib/telegram-link");
		const token = generateLinkToken(5);
		validateAndUseLinkToken(token); // gebruikt

		await post({
			message: { text: `/start link_${token}`, chat: { id: 111 }, from: {} },
		});

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(
			111,
			expect.stringContaining("verlopen of al gebruikt"),
		);
	});

	it("/help voor niet-admin toont user-instructies", async () => {
		await post({
			message: { text: "/help", chat: { id: 5555 }, from: {} },
		});

		expect(sendTelegramToChatMock).toHaveBeenCalled();
		const [receivedChat, receivedText] = sendTelegramToChatMock.mock.calls[0];
		expect(receivedChat).toBe(5555);
		expect(receivedText).toContain("/link");
		expect(receivedText).toContain("/berichten");
		// Admin-alleen commando's mogen niet in user-help staan
		expect(receivedText).not.toContain("/stats");
		expect(receivedText).not.toContain("/pending");
	});

	it("/help voor admin toont admin-help", async () => {
		await post({
			message: { text: "/help", chat: { id: 999 }, from: {} }, // chat = TELEGRAM_CHAT_ID
		});

		expect(sendTelegramMock).toHaveBeenCalled();
		const adminHelp = sendTelegramMock.mock.calls[0][0];
		expect(adminHelp).toContain("/stats");
		expect(adminHelp).toContain("/pending");
	});

	it("/unlink verwijdert de koppeling voor een gekoppelde user", async () => {
		const { linkTelegramToUser } = await import("@/lib/telegram-link");
		linkTelegramToUser(42, 7777, "bob");

		await post({
			message: { text: "/unlink", chat: { id: 7777 }, from: {} },
		});

		const count = memdb
			.prepare("SELECT count(*) as c FROM telegram_links WHERE profile_user_id = 42")
			.get() as { c: number };
		expect(count.c).toBe(0);

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(7777, "Koppeling verwijderd.");
	});

	it("/unlink zonder actieve koppeling meldt dat netjes", async () => {
		await post({
			message: { text: "/unlink", chat: { id: 8888 }, from: {} },
		});

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(8888, "Je hebt geen actieve koppeling.");
	});

	it("/stats werkt alleen voor admin", async () => {
		await post({
			message: { text: "/stats", chat: { id: 5555 }, from: {} }, // niet-admin
		});
		expect(sendTelegramMock).not.toHaveBeenCalled();

		await post({
			message: { text: "/stats", chat: { id: 999 }, from: {} }, // admin
		});
		expect(sendTelegramMock).toHaveBeenCalledWith("stats");
	});

	it("/link toont koppel-instructies", async () => {
		await post({
			message: { text: "/link", chat: { id: 5555 }, from: {} },
		});

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(
			5555,
			expect.stringContaining("Koppel je Telegram"),
		);
	});

	it("/berichten voor niet-gekoppelde user wijst naar /link", async () => {
		await post({
			message: { text: "/berichten", chat: { id: 5555 }, from: {} },
		});

		expect(sendTelegramToChatMock).toHaveBeenCalledWith(5555, expect.stringContaining("/link"));
	});

	it("/berichten voor admin toont aantal ongelezen", async () => {
		// Seed wat conversation_messages tabellen
		memdb.exec(`
			CREATE TABLE IF NOT EXISTS conversations (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				subject TEXT NOT NULL,
				participant_one INTEGER NOT NULL,
				participant_two INTEGER NOT NULL,
				is_admin_thread INTEGER NOT NULL DEFAULT 0,
				last_message_at INTEGER NOT NULL,
				created_at INTEGER NOT NULL
			);
			CREATE TABLE IF NOT EXISTS conversation_messages (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				conversation_id INTEGER NOT NULL,
				sender_id INTEGER NOT NULL,
				body TEXT NOT NULL,
				read_at INTEGER,
				created_at INTEGER NOT NULL
			);
		`);
		memdb
			.prepare(
				"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (1, 5, 'hi', 123), (1, 5, 'hoi', 124)",
			)
			.run();

		await post({
			message: { text: "/berichten", chat: { id: 999 }, from: {} },
		});

		expect(sendTelegramMock).toHaveBeenCalled();
		const txt = sendTelegramMock.mock.calls[0][0];
		expect(txt).toContain("2 ongelezen");
	});
});
