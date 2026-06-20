import { createHash, randomBytes } from "node:crypto";

/**
 * Shared helpers for the roadmap + survey + character-dismissal APIs.
 *
 * We hash IP + User-Agent + a server-side secret salt so the value cannot
 * be reversed and cannot be cross-joined with analytics (which uses a
 * different, non-secret per-day salt).
 *
 * The salt is loaded from env var `SURVEY_SALT`. If it's missing the system
 * falls back to a per-process random salt — that means hashes don't persist
 * across restarts, which is a SAFE default (worst case: a duplicate vote)
 * and avoids accidentally deploying a deterministic hash with a weak salt.
 * In production SURVEY_SALT MUST be set, see .env.example.
 */

// In-memory fallback so tests and dev work without env setup. Regenerated per process.
let fallbackSalt: string | null = null;
function getSalt(): string {
	const fromEnv = process.env.SURVEY_SALT;
	if (fromEnv && fromEnv.length >= 16) return fromEnv;
	if (!fallbackSalt) {
		fallbackSalt = randomBytes(32).toString("hex");
		if (process.env.NODE_ENV === "production") {
			console.warn(
				"[survey-hash] SURVEY_SALT not set in production — using ephemeral fallback. " +
					"Set SURVEY_SALT in the environment to persist anti-dedup hashes across restarts.",
			);
		}
	}
	return fallbackSalt;
}

/**
 * Hash ip + ua with the survey salt. Returns a 32-char hex slice.
 * "unknown" IP is allowed — behind a correctly-configured proxy that's
 * never the case, but we don't want to throw in dev.
 */
export function makeVoterHash(ip: string, ua: string): string {
	return createHash("sha256").update(`${ip}|${ua}|${getSalt()}`).digest("hex").slice(0, 32);
}

/**
 * Normalise an email for hashing: lowercase + trim. Returns null for
 * obviously-invalid input (empty, no @) so callers can skip storing.
 */
export function makeEmailHash(email: string | null | undefined): string | null {
	if (!email) return null;
	const normalised = email.trim().toLowerCase();
	if (normalised.length < 3 || !normalised.includes("@")) return null;
	return createHash("sha256").update(`${normalised}|${getSalt()}`).digest("hex").slice(0, 32);
}

/**
 * Extract the client IP from Next.js request headers. Handles x-forwarded-for
 * (first entry, trimmed). Falls back to "unknown".
 */
export function extractIp(headerLike: { get(name: string): string | null }): string {
	return headerLike.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Validate email format + length. Shared with other routes' validation style.
 */
export function isValidEmail(email: string): boolean {
	if (email.length > 254) return false;
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
