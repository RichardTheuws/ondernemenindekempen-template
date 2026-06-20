import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
	CREATE TABLE telegram_reply_contexts (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		telegram_chat_id INTEGER NOT NULL,
		context_type TEXT NOT NULL,
		context_id INTEGER NOT NULL,
		created_at INTEGER NOT NULL,
		expires_at INTEGER NOT NULL
	);
	CREATE TABLE conversations (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		subject TEXT NOT NULL,
		participant_one INTEGER NOT NULL,
		participant_two INTEGER NOT NULL,
		is_admin_thread INTEGER NOT NULL DEFAULT 0,
		last_message_at INTEGER NOT NULL,
		status TEXT NOT NULL DEFAULT 'active',
		created_at INTEGER NOT NULL
	);
	CREATE TABLE conversation_messages (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		conversation_id INTEGER NOT NULL,
		sender_id INTEGER NOT NULL,
		body TEXT NOT NULL,
		read_at INTEGER,
		telegram_msg_id INTEGER,
		created_at INTEGER NOT NULL
	);
	CREATE TABLE profile_users (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		email TEXT,
		status TEXT NOT NULL DEFAULT 'active'
	);
	CREATE TABLE claims (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		claimant_id INTEGER NOT NULL,
		status TEXT NOT NULL
	);
`);

vi.mock("@/lib/db", () => ({ sqlite: memdb, db: {} }));
vi.mock("@/lib/email", () => ({
	sendAgencyNotificationEmail: vi.fn(),
	sendClaimApprovedEmail: vi.fn(),
	sendClaimRejectedEmail: vi.fn(),
	sendEmail: vi.fn(),
}));
vi.mock("@/lib/email/transactional", () => ({
	sendNewMessageEmail: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/email/templates", () => ({ wrapTemplate: (s: string) => s }));
vi.mock("@/lib/db/search", () => ({ rebuildFts: vi.fn() }));
vi.mock("@/lib/entity-utils", () => ({ getEntityName: () => "Entity" }));
vi.mock("@/lib/feeds/gemeente-detector", () => ({ detectGemeente: () => null }));
vi.mock("@/lib/text-utils", () => ({ generateSlug: (s: string) => s }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const sendTelegramMock = vi.fn().mockResolvedValue(undefined);
const sendTelegramToChatMock = vi.fn().mockResolvedValue(undefined);
const notifyUserOfNewMessageMock = vi.fn().mockResolvedValue(undefined);
vi.mock("@/lib/notifications", () => ({
	sendTelegram: sendTelegramMock,
	sendTelegramToChat: sendTelegramToChatMock,
	notifyUserOfNewMessage: notifyUserOfNewMessageMock,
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

function seedConversation(convId: number, p1: number, p2: number, subject = "Topic") {
	const now = Math.floor(Date.now() / 1000);
	memdb
		.prepare(
			"INSERT INTO conversations (id, subject, participant_one, participant_two, is_admin_thread, last_message_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
		)
		.run(convId, subject, p1, p2, p2 === 0 ? 1 : 0, now, now);
}

function seedUser(id: number, name: string, email: string | null = null, status = "active") {
	memdb
		.prepare("INSERT INTO profile_users (id, name, email, status) VALUES (?, ?, ?, ?)")
		.run(id, name, email, status);
}

function seedClaim(claimantId: number, status = "approved") {
	memdb.prepare("INSERT INTO claims (claimant_id, status) VALUES (?, ?)").run(claimantId, status);
}

describe("Telegram webhook — user reply flow", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		memdb.exec(
			"DELETE FROM telegram_links; DELETE FROM telegram_reply_contexts; DELETE FROM conversations; DELETE FROM conversation_messages; DELETE FROM profile_users; DELETE FROM claims;",
		);
		process.env.TELEGRAM_WEBHOOK_SECRET = "test-secret";
		process.env.TELEGRAM_CHAT_ID = "999"; // admin
	});

	afterEach(() => {
		vi.resetModules();
	});

	describe("user_msg_reply callback", () => {
		it("weigert callback als chat niet gekoppeld is", async () => {
			seedConversation(10, 1, 2);

			await post({
				callback_query: {
					id: "cb1",
					data: "user_msg_reply:10",
					message: { chat: { id: 5555 }, message_id: 1 },
				},
			});

			expect(sendTelegramToChatMock).toHaveBeenCalledWith(
				5555,
				expect.stringContaining("niet (meer) gekoppeld"),
			);
			// Geen reply-context opgeslagen
			const ctxCount = memdb.prepare("SELECT count(*) as c FROM telegram_reply_contexts").get() as {
				c: number;
			};
			expect(ctxCount.c).toBe(0);
		});

		it("weigert callback als user geen participant is", async () => {
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(3, 5555, null); // user 3 gekoppeld
			seedConversation(10, 1, 2); // user 3 niet in gesprek

			await post({
				callback_query: {
					id: "cb1",
					data: "user_msg_reply:10",
					message: { chat: { id: 5555 }, message_id: 1 },
				},
			});

			expect(sendTelegramToChatMock).toHaveBeenCalledWith(
				5555,
				expect.stringContaining("geen deelnemer"),
			);
		});

		it("slaat reply-context op bij authorized user", async () => {
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(1, 5555, null); // user 1 gekoppeld
			seedConversation(10, 1, 2);

			await post({
				callback_query: {
					id: "cb1",
					data: "user_msg_reply:10",
					message: { chat: { id: 5555 }, message_id: 1 },
				},
			});

			const ctx = memdb
				.prepare("SELECT context_type, context_id FROM telegram_reply_contexts")
				.get() as { context_type: string; context_id: number } | undefined;
			expect(ctx).toEqual({ context_type: "conversation_user", context_id: 10 });
		});
	});

	describe("user reply message handling", () => {
		it("insert'et bericht met correct sender_id bij user reply", async () => {
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(1, 5555, null);
			seedUser(1, "Alice");
			seedUser(2, "Bob", "bob@x.nl");
			seedClaim(1);
			seedConversation(10, 1, 2);

			// Eerst callback om reply-context te zetten
			await post({
				callback_query: {
					id: "cb",
					data: "user_msg_reply:10",
					message: { chat: { id: 5555 }, message_id: 1 },
				},
			});
			expect(sendTelegramToChatMock).toHaveBeenCalled(); // callback response

			// Dan het reply-bericht
			await post({
				message: {
					text: "Hoi Bob, dit is mijn antwoord",
					chat: { id: 5555 },
					reply_to_message: { message_id: 1 },
				},
			});

			const msg = memdb
				.prepare("SELECT sender_id, body FROM conversation_messages WHERE conversation_id = 10")
				.get() as { sender_id: number; body: string } | undefined;
			expect(msg).toEqual({ sender_id: 1, body: "Hoi Bob, dit is mijn antwoord" });

			// Reply-context is geconsumeerd
			const ctxCount = memdb.prepare("SELECT count(*) as c FROM telegram_reply_contexts").get() as {
				c: number;
			};
			expect(ctxCount.c).toBe(0);

			// Ontvanger moet genotificeerd zijn (user 2)
			expect(notifyUserOfNewMessageMock).toHaveBeenCalledWith(
				expect.objectContaining({ recipientUserId: 2, senderName: "Alice" }),
			);
		});

		it("weigert reply als user's claim is ingetrokken", async () => {
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(1, 5555, null);
			seedUser(1, "Alice");
			seedUser(2, "Bob");
			// geen approved claim voor user 1
			seedClaim(1, "revoked");
			seedConversation(10, 1, 2);

			// Forceer reply-context (bypass callback-authorization check)
			memdb
				.prepare(
					"INSERT INTO telegram_reply_contexts (telegram_chat_id, context_type, context_id, created_at, expires_at) VALUES (?, 'conversation_user', 10, ?, ?)",
				)
				.run(5555, Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000) + 1800);

			await post({
				message: {
					text: "Pogingen tot posten zonder claim",
					chat: { id: 5555 },
					reply_to_message: { message_id: 1 },
				},
			});

			// Geen bericht ingevoegd
			const count = memdb
				.prepare("SELECT count(*) as c FROM conversation_messages WHERE conversation_id = 10")
				.get() as { c: number };
			expect(count.c).toBe(0);

			expect(sendTelegramToChatMock).toHaveBeenCalledWith(
				5555,
				expect.stringContaining("geverifieerd profiel"),
			);
		});

		it("user reply aan admin-thread stuurt admin-Telegram notificatie", async () => {
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(7, 5555, null);
			seedUser(7, "Charlie");
			seedClaim(7);
			seedConversation(20, 7, 0); // admin-thread (participant_two = 0)

			memdb
				.prepare(
					"INSERT INTO telegram_reply_contexts (telegram_chat_id, context_type, context_id, created_at, expires_at) VALUES (?, 'conversation_user', 20, ?, ?)",
				)
				.run(5555, Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000) + 1800);

			await post({
				message: {
					text: "Antwoord aan admin",
					chat: { id: 5555 },
					reply_to_message: { message_id: 1 },
				},
			});

			// Admin-Telegram moet gestuurd zijn
			expect(sendTelegramMock).toHaveBeenCalled();
			const adminMsg = sendTelegramMock.mock.calls[0][0];
			expect(adminMsg).toContain("Charlie");
			expect(adminMsg).toContain("Antwoord aan admin");

			// En geen notifyUserOfNewMessage (ontvanger = admin)
			expect(notifyUserOfNewMessageMock).not.toHaveBeenCalled();
		});

		it("reply zonder reply_to_message veld wordt toch verwerkt als er een context is", async () => {
			// Regressie: Telegram clients zetten reply_to_message NIET automatisch
			// wanneer een user typt na een inline-button-klik. De webhook moet de
			// opgeslagen reply-context alsnog consumeren.
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(4, 6666, null);
			seedUser(4, "Piet");
			seedUser(5, "Quinn", "quinn@x.nl");
			seedClaim(4);
			seedConversation(50, 4, 5);

			memdb
				.prepare(
					"INSERT INTO telegram_reply_contexts (telegram_chat_id, context_type, context_id, created_at, expires_at) VALUES (?, 'conversation_user', 50, ?, ?)",
				)
				.run(6666, Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000) + 1800);

			await post({
				message: {
					text: "Reply zonder reply_to_message veld",
					chat: { id: 6666 },
					// GEEN reply_to_message — exact wat Telegram doet na inline button
				},
			});

			const msg = memdb
				.prepare("SELECT sender_id, body FROM conversation_messages WHERE conversation_id = 50")
				.get() as { sender_id: number; body: string } | undefined;
			expect(msg).toEqual({ sender_id: 4, body: "Reply zonder reply_to_message veld" });
		});

		it("admin-chat die ook user is: user_msg_reply context → sender_id = user-id (niet 0)", async () => {
			// Scenario: Richard heeft chat 999 = TELEGRAM_CHAT_ID ÉN z'n chat is
			// gekoppeld aan profile_user 3. Hij klikt user_msg_reply op een
			// bericht naar z'n bedrijf en antwoordt. Sender moet user 3 zijn,
			// niet admin (0), ondanks dat de chat admin-chat is.
			const { linkTelegramToUser } = await import("@/lib/telegram-link");
			linkTelegramToUser(3, 999, null);
			seedUser(3, "Richard Theuws");
			seedUser(5, "Klant X", "klant@example.com");
			seedClaim(3);
			seedConversation(40, 5, 3); // klant → Richard's bedrijf, geen admin-thread

			memdb
				.prepare(
					"INSERT INTO telegram_reply_contexts (telegram_chat_id, context_type, context_id, created_at, expires_at) VALUES (?, 'conversation_user', 40, ?, ?)",
				)
				.run(999, Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000) + 1800);

			await post({
				message: {
					text: "Bedankt voor je bericht",
					chat: { id: 999 },
					reply_to_message: { message_id: 1 },
				},
			});

			const msg = memdb
				.prepare("SELECT sender_id, body FROM conversation_messages WHERE conversation_id = 40")
				.get() as { sender_id: number; body: string };
			expect(msg.sender_id).toBe(3); // NIET 0
			expect(msg.body).toBe("Bedankt voor je bericht");

			// Klant X wordt genotificeerd met Richard Theuws als afzender
			expect(notifyUserOfNewMessageMock).toHaveBeenCalledWith(
				expect.objectContaining({ recipientUserId: 5, senderName: "Richard Theuws" }),
			);
		});

		it("admin reply via Telegram notifieert gekoppelde user via notifyUserOfNewMessage", async () => {
			seedUser(1, "Alice", "alice@x.nl");
			seedConversation(30, 1, 0);

			// Admin (chat_id = 999 = TELEGRAM_CHAT_ID) bouwt reply-context
			memdb
				.prepare(
					"INSERT INTO telegram_reply_contexts (telegram_chat_id, context_type, context_id, created_at, expires_at) VALUES (?, 'conversation', 30, ?, ?)",
				)
				.run(999, Math.floor(Date.now() / 1000), Math.floor(Date.now() / 1000) + 1800);

			await post({
				message: {
					text: "Admin antwoord",
					chat: { id: 999 },
					reply_to_message: { message_id: 1 },
				},
			});

			const msg = memdb
				.prepare("SELECT sender_id FROM conversation_messages WHERE conversation_id = 30")
				.get() as { sender_id: number };
			expect(msg.sender_id).toBe(0); // admin

			expect(notifyUserOfNewMessageMock).toHaveBeenCalledWith(
				expect.objectContaining({ recipientUserId: 1, senderName: "Richard - OidK" }),
			);
		});
	});
});
