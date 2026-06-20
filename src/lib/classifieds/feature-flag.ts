/**
 * Classifieds (Vraag & aanbod) feature-flag helper.
 *
 * Reads `admin_settings.classifieds.enabled`. Runtime (no rebuild needed to
 * toggle) — NOT build-time (no NEXT_PUBLIC_*, see shared.md). Value is a
 * JSON-compatible string: `"true"` / `"false"`.
 *
 * Uses `unstable_cache` with a 60s TTL, same pattern as
 * `src/lib/community/feature-flag.ts` — the flag changes rarely, is not
 * user-specific, and invalidating-on-toggle is fine because the admin-UI for
 * it is not in v1.
 *
 * Note: `unstable_cache` serialises via JSON — our cached value is a plain
 * boolean, so no Map/Date pitfalls.
 */
import { sqlite } from "@/lib/db";
import { unstable_cache } from "next/cache";
import { CommunityError } from "../community/errors";

const CACHE_TTL_SECONDS = 60;
const FLAG_KEY = "classifieds.enabled";

/**
 * Raw (uncached) read. Separate from the cached entry point so tests can
 * assert the underlying DB read without hitting Next.js' cache layer.
 *
 * @internal exported for tests; prefer `isClassifiedsEnabled()`.
 */
export function readClassifiedsEnabledFromDb(): boolean {
	try {
		const row = sqlite.prepare("SELECT value FROM admin_settings WHERE key = ?").get(FLAG_KEY) as
			| { value: string }
			| undefined;
		if (!row) return false;
		return row.value === "true" || row.value === "1";
	} catch {
		// If the table doesn't exist yet (fresh DB, pre-setup), default OFF.
		return false;
	}
}

const cachedRead = unstable_cache(
	async () => readClassifiedsEnabledFromDb(),
	["classifieds.enabled"],
	{
		revalidate: CACHE_TTL_SECONDS,
		tags: ["classifieds-flag"],
	},
);

/**
 * Is the classifieds feature-flag currently enabled? API callers use this
 * to decide whether to serve / reject.
 */
export async function isClassifiedsEnabled(): Promise<boolean> {
	return cachedRead();
}

/**
 * Guard for handlers: throws when the classifieds flag is off.
 *
 * There is no dedicated `E_CLASSIFIEDS_DISABLED` code in the `ForumErrorCode`
 * union (brief-05 §5 doesn't list one). Rather than inventing one here —
 * which would break the single-source-of-truth rule in types.ts — we reuse
 * `E_FTS_INDEX_UNAVAILABLE` (HTTP 503, "service kortstondig niet
 * beschikbaar"). The `detail` field carries the specific reason for
 * telemetry. Same pattern as community's `assertCommunityEnabled`.
 */
export async function assertClassifiedsEnabled(): Promise<void> {
	const enabled = await isClassifiedsEnabled();
	if (!enabled) {
		throw new CommunityError("E_FTS_INDEX_UNAVAILABLE", {
			detail: "classifieds.enabled=false (feature-flag)",
		});
	}
}

/** Read the grace-period (days) for expiry cron. Default 7. */
export function readGracePeriodDays(): number {
	try {
		const row = sqlite
			.prepare("SELECT value FROM admin_settings WHERE key = ?")
			.get("classifieds.grace_period_days") as { value: string } | undefined;
		if (!row) return 7;
		const n = Number(row.value);
		return Number.isFinite(n) && n >= 0 ? n : 7;
	} catch {
		return 7;
	}
}
