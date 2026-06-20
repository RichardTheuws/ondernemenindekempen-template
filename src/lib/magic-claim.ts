import { randomBytes } from "node:crypto";
import { sqlite } from "@/lib/db";

const TOKEN_EXPIRY_SECONDS = 7 * 24 * 60 * 60; // 7 days

interface GenerateTokenSuccess {
	success: true;
	token: string;
}

interface GenerateTokenError {
	success: false;
	error: string;
}

export type GenerateTokenResult = GenerateTokenSuccess | GenerateTokenError;

/**
 * Generate a magic claim token for one-click business claiming via email.
 * Stores the token in the magic_claim_tokens table with a 7-day expiry.
 * Returns { success: true, token } on success or { success: false, error } on failure.
 */
export function generateMagicClaimToken(businessId: number, email: string): GenerateTokenResult {
	try {
		const token = randomBytes(32).toString("hex"); // 64-char hex
		const now = Math.floor(Date.now() / 1000);
		const expiresAt = now + TOKEN_EXPIRY_SECONDS;

		sqlite
			.prepare(
				"INSERT INTO magic_claim_tokens (token, business_id, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
			)
			.run(token, businessId, email.toLowerCase().trim(), now, expiresAt);

		return { success: true, token };
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		return {
			success: false,
			error: `Token generatie mislukt voor business ${businessId}: ${message}`,
		};
	}
}

interface MagicClaimResult {
	businessId: number;
	email: string;
}

/**
 * Read-only check of een magic-link token nog geldig is, zonder het te consumeren.
 * Gebruikt door de GET-handler om een bevestigings-pagina te tonen vóórdat de claim
 * wordt geëffectueerd. Voorkomt dat email security-scanners die GET-requests doen
 * de claim onbedoeld activeren.
 */
export function peekMagicClaimToken(token: string): MagicClaimResult | null {
	const now = Math.floor(Date.now() / 1000);
	const row = sqlite
		.prepare(
			"SELECT business_id, email FROM magic_claim_tokens WHERE token = ? AND expires_at > ? AND used_at IS NULL",
		)
		.get(token, now) as { business_id: number; email: string } | undefined;
	if (!row) return null;
	return { businessId: row.business_id, email: row.email };
}

/**
 * Validate a magic claim token. If valid:
 * - Marks it as used (sets used_at)
 * - Returns { businessId, email }
 *
 * Returns null if the token is invalid, expired, or already used.
 */
export function validateAndUseMagicClaimToken(token: string): MagicClaimResult | null {
	const now = Math.floor(Date.now() / 1000);

	const row = sqlite
		.prepare(
			"SELECT id, business_id, email FROM magic_claim_tokens WHERE token = ? AND expires_at > ? AND used_at IS NULL",
		)
		.get(token, now) as { id: number; business_id: number; email: string } | undefined;

	if (!row) return null;

	// Mark as used
	sqlite.prepare("UPDATE magic_claim_tokens SET used_at = ? WHERE id = ?").run(now, row.id);

	return {
		businessId: row.business_id,
		email: row.email,
	};
}

/**
 * Delete all expired magic claim tokens from the database.
 * Returns the number of deleted tokens.
 */
export function cleanupExpiredTokens(): number {
	const now = Math.floor(Date.now() / 1000);
	const result = sqlite.prepare("DELETE FROM magic_claim_tokens WHERE expires_at < ?").run(now);
	return result.changes;
}
