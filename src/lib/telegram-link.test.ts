import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// In-memory SQLite bootstrap — schema mirror van src/lib/db/schema/telegram.ts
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

vi.mock("@/lib/db", () => ({ sqlite: memdb }));

describe("telegram-link helpers", () => {
	beforeEach(() => {
		memdb.exec("DELETE FROM telegram_links; DELETE FROM telegram_link_tokens;");
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	describe("generateLinkToken + validateAndUseLinkToken", () => {
		it("genereert een 48-char hex token en valideert hem exact één keer", async () => {
			const { generateLinkToken, validateAndUseLinkToken } = await import("./telegram-link");

			const token = generateLinkToken(7);
			expect(token).toMatch(/^[a-f0-9]{48}$/);

			// First use: returns user id
			expect(validateAndUseLinkToken(token)).toBe(7);
			// Second use: already used
			expect(validateAndUseLinkToken(token)).toBeNull();
		});

		it("weigert een onbekend token", async () => {
			const { validateAndUseLinkToken } = await import("./telegram-link");
			expect(validateAndUseLinkToken("does-not-exist")).toBeNull();
		});

		it("weigert een verlopen token", async () => {
			const { generateLinkToken, validateAndUseLinkToken } = await import("./telegram-link");

			const token = generateLinkToken(42);

			// Shift DB expires_at naar het verleden om verstrijken te simuleren
			const past = Math.floor(Date.now() / 1000) - 1;
			memdb.prepare("UPDATE telegram_link_tokens SET expires_at = ?").run(past);

			expect(validateAndUseLinkToken(token)).toBeNull();
		});
	});

	describe("linkTelegramToUser + getTelegramLink", () => {
		it("koppelt chat_id aan user en getTelegramLink haalt hem op", async () => {
			const { linkTelegramToUser, getTelegramLink } = await import("./telegram-link");

			linkTelegramToUser(10, 555, "ondernemer");
			const link = getTelegramLink(10);

			expect(link).toEqual({
				profileUserId: 10,
				telegramChatId: 555,
				telegramUsername: "ondernemer",
				linkedAt: expect.any(Number),
			});
		});

		it("is idempotent — overschrijft bestaande link voor dezelfde user", async () => {
			const { linkTelegramToUser, getTelegramLink } = await import("./telegram-link");

			linkTelegramToUser(10, 111, "oud");
			linkTelegramToUser(10, 222, "nieuw");

			const link = getTelegramLink(10);
			expect(link?.telegramChatId).toBe(222);
			expect(link?.telegramUsername).toBe("nieuw");

			// Slechts één rij
			const count = memdb
				.prepare("SELECT count(*) as c FROM telegram_links WHERE profile_user_id = ?")
				.get(10) as { c: number };
			expect(count.c).toBe(1);
		});

		it("getTelegramLink retourneert null bij geen koppeling", async () => {
			const { getTelegramLink } = await import("./telegram-link");
			expect(getTelegramLink(999)).toBeNull();
		});

		it("verwijdert concurrent koppelingen van dezelfde chat_id aan andere users", async () => {
			const { linkTelegramToUser, getTelegramLink, getProfileUserByChatId } = await import(
				"./telegram-link"
			);

			// User 1 koppelt chat 500
			linkTelegramToUser(1, 500, "alice");
			expect(getTelegramLink(1)?.telegramChatId).toBe(500);

			// User 2 koppelt dezelfde chat 500 — user 1 verliest de koppeling
			linkTelegramToUser(2, 500, "bob");

			expect(getTelegramLink(1)).toBeNull();
			expect(getTelegramLink(2)?.telegramChatId).toBe(500);
			expect(getProfileUserByChatId(500)).toBe(2);

			// Slechts één rij voor deze chat_id
			const count = memdb
				.prepare("SELECT count(*) as c FROM telegram_links WHERE telegram_chat_id = 500")
				.get() as { c: number };
			expect(count.c).toBe(1);
		});
	});

	describe("getProfileUserByChatId", () => {
		it("vindt de user op basis van chat_id", async () => {
			const { linkTelegramToUser, getProfileUserByChatId } = await import("./telegram-link");

			linkTelegramToUser(33, 888, null);
			expect(getProfileUserByChatId(888)).toBe(33);
			expect(getProfileUserByChatId(999)).toBeNull();
		});
	});

	describe("unlinkTelegram", () => {
		it("verwijdert de koppeling en retourneert true", async () => {
			const { linkTelegramToUser, unlinkTelegram, getTelegramLink } = await import(
				"./telegram-link"
			);

			linkTelegramToUser(5, 100, null);
			expect(unlinkTelegram(5)).toBe(true);
			expect(getTelegramLink(5)).toBeNull();
		});

		it("retourneert false als er geen koppeling was", async () => {
			const { unlinkTelegram } = await import("./telegram-link");
			expect(unlinkTelegram(999)).toBe(false);
		});
	});

	describe("cleanupExpiredLinkTokens", () => {
		it("verwijdert verlopen en langgeleden-gebruikte tokens", async () => {
			const { generateLinkToken, cleanupExpiredLinkTokens } = await import("./telegram-link");

			const now = Math.floor(Date.now() / 1000);

			// Actief token (expires in 15m) — moet BLIJVEN
			generateLinkToken(1);

			// Verlopen token (expires_at in verleden) — moet WEG
			generateLinkToken(2);
			memdb
				.prepare("UPDATE telegram_link_tokens SET expires_at = ? WHERE profile_user_id = 2")
				.run(now - 100);

			// Gebruikt 30 dagen geleden — moet WEG bij default retentie (7d)
			generateLinkToken(3);
			memdb
				.prepare("UPDATE telegram_link_tokens SET used_at = ? WHERE profile_user_id = 3")
				.run(now - 30 * 24 * 60 * 60);

			// Recent gebruikt (1 dag geleden) — moet BLIJVEN bij default retentie (7d)
			generateLinkToken(4);
			memdb
				.prepare("UPDATE telegram_link_tokens SET used_at = ? WHERE profile_user_id = 4")
				.run(now - 24 * 60 * 60);

			const deleted = cleanupExpiredLinkTokens();
			expect(deleted).toBe(2);

			const remaining = memdb.prepare("SELECT profile_user_id FROM telegram_link_tokens").all() as {
				profile_user_id: number;
			}[];
			expect(remaining.map((r) => r.profile_user_id).sort()).toEqual([1, 4]);
		});
	});
});
