import { randomBytes } from "node:crypto";
import { sqlite } from "@/lib/db";

// Linking tokens leven 15 min — genoeg om /start uit te voeren, kort genoeg
// om niet te lekken (PRD §8.4).
const LINK_TOKEN_EXPIRY_SECONDS = 15 * 60;

export interface TelegramLink {
	profileUserId: number;
	telegramChatId: number;
	telegramUsername: string | null;
	linkedAt: number;
}

/**
 * Genereer een eenmalig token om een Telegram-chat aan een profile_user
 * te koppelen. De user krijgt een t.me/bot?start=link_<token> URL.
 */
export function generateLinkToken(profileUserId: number): string {
	const token = randomBytes(24).toString("hex"); // 48-char hex
	const now = Math.floor(Date.now() / 1000);
	const expiresAt = now + LINK_TOKEN_EXPIRY_SECONDS;

	sqlite
		.prepare(
			"INSERT INTO telegram_link_tokens (profile_user_id, token, expires_at, created_at) VALUES (?, ?, ?, ?)",
		)
		.run(profileUserId, token, expiresAt, now);

	return token;
}

/**
 * Valideer een link-token en markeer als gebruikt. Retourneert de
 * profile_user_id bij succes, of null bij een ongeldig/verlopen/reeds-gebruikt
 * token.
 */
export function validateAndUseLinkToken(token: string): number | null {
	const now = Math.floor(Date.now() / 1000);

	const row = sqlite
		.prepare(
			"SELECT id, profile_user_id FROM telegram_link_tokens WHERE token = ? AND expires_at > ? AND used_at IS NULL",
		)
		.get(token, now) as { id: number; profile_user_id: number } | undefined;

	if (!row) return null;

	sqlite.prepare("UPDATE telegram_link_tokens SET used_at = ? WHERE id = ?").run(now, row.id);

	return row.profile_user_id;
}

/**
 * Koppel een Telegram-chat aan een profile_user.
 *
 * Idempotent voor dezelfde user: overschrijft bestaande koppeling.
 *
 * Chat-id-uniciteit: het schema heeft GEEN unique-constraint op
 * telegram_chat_id (een niet-backwards-compatibele migratie). Daarom
 * ruimen we hier eventuele andere koppelingen met dezelfde chat_id op
 * voor we inserten — anders zou `getProfileUserByChatId` meerdere
 * matches kunnen vinden. Scenario: één persoon koppelt meerdere
 * profielen aan zijn Telegram, of een doorgestuurde link — de
 * laatste-wint semantiek is het meest voorspelbaar.
 */
export function linkTelegramToUser(
	profileUserId: number,
	telegramChatId: number,
	telegramUsername: string | null,
): void {
	const now = Math.floor(Date.now() / 1000);

	sqlite
		.prepare("DELETE FROM telegram_links WHERE telegram_chat_id = ? AND profile_user_id != ?")
		.run(telegramChatId, profileUserId);

	sqlite
		.prepare(
			`INSERT INTO telegram_links (profile_user_id, telegram_chat_id, telegram_username, linked_at)
			 VALUES (?, ?, ?, ?)
			 ON CONFLICT(profile_user_id) DO UPDATE SET
				telegram_chat_id = excluded.telegram_chat_id,
				telegram_username = excluded.telegram_username,
				linked_at = excluded.linked_at`,
		)
		.run(profileUserId, telegramChatId, telegramUsername, now);
}

/**
 * Verwijder de Telegram-koppeling voor een profile_user. Retourneert
 * true als er iets verwijderd is, false als er geen koppeling bestond.
 */
export function unlinkTelegram(profileUserId: number): boolean {
	const result = sqlite
		.prepare("DELETE FROM telegram_links WHERE profile_user_id = ?")
		.run(profileUserId);
	return result.changes > 0;
}

/**
 * Haal de Telegram-koppeling op voor een profile_user.
 */
export function getTelegramLink(profileUserId: number): TelegramLink | null {
	const row = sqlite
		.prepare(
			"SELECT profile_user_id, telegram_chat_id, telegram_username, linked_at FROM telegram_links WHERE profile_user_id = ?",
		)
		.get(profileUserId) as
		| {
				profile_user_id: number;
				telegram_chat_id: number;
				telegram_username: string | null;
				linked_at: number;
		  }
		| undefined;

	if (!row) return null;

	return {
		profileUserId: row.profile_user_id,
		telegramChatId: row.telegram_chat_id,
		telegramUsername: row.telegram_username,
		linkedAt: row.linked_at,
	};
}

/**
 * Lookup welke profile_user is gekoppeld aan een Telegram chat_id.
 * Retourneert null als niet gekoppeld.
 */
export function getProfileUserByChatId(telegramChatId: number): number | null {
	const row = sqlite
		.prepare("SELECT profile_user_id FROM telegram_links WHERE telegram_chat_id = ?")
		.get(telegramChatId) as { profile_user_id: number } | undefined;
	return row?.profile_user_id ?? null;
}

/**
 * Verwijder verlopen en gebruikte link-tokens (retentie). Aangesproken
 * door de dagelijkse cleanup-cron.
 */
export function cleanupExpiredLinkTokens(retentionSecondsAfterUse = 7 * 24 * 60 * 60): number {
	const now = Math.floor(Date.now() / 1000);
	const usedCutoff = now - retentionSecondsAfterUse;

	const result = sqlite
		.prepare(
			"DELETE FROM telegram_link_tokens WHERE expires_at < ? OR (used_at IS NOT NULL AND used_at < ?)",
		)
		.run(now, usedCutoff);
	return result.changes;
}
