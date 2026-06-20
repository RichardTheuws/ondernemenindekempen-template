import { sqlite } from "@/lib/db";
/**
 * Community feature-flag helper.
 *
 * Reads `admin_settings.community.enabled`. Runtime (no rebuild needed to
 * toggle) — NOT build-time (no NEXT_PUBLIC_*, see shared.md). Value is a
 * JSON-compatible string: `"true"` / `"false"`.
 *
 * Uses `unstable_cache` with a 60s TTL: the flag changes rarely, is not
 * user-specific, and invalidating-on-toggle is fine because admin UI isn't
 * in v1 (flag changes via `seed-admin-settings.ts` + deploy / SQL).
 *
 * Note: `unstable_cache` serialises via JSON — our cached value is a plain
 * boolean, so no Map/Date pitfalls.
 */
import { unstable_cache } from "next/cache";
import { CommunityError } from "./errors";

const CACHE_TTL_SECONDS = 60;
const FLAG_KEY = "community.enabled";

/**
 * Raw (uncached) read. Separate from the cached entry point so tests can
 * assert the underlying DB read without hitting Next.js' cache layer.
 *
 * @internal exported for tests; prefer `isCommunityEnabled()`.
 */
export function readCommunityEnabledFromDb(): boolean {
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

const cachedRead = unstable_cache(async () => readCommunityEnabledFromDb(), ["community.enabled"], {
	revalidate: CACHE_TTL_SECONDS,
	tags: ["community-flag"],
});

/**
 * Is the community feature flag currently enabled? API callers use this
 * to decide whether to reject mutations / return 503 on content endpoints.
 *
 * Cached 60s via `unstable_cache` — acceptable staleness for a toggle that
 * is expected to flip at most once per deploy.
 */
export async function isCommunityEnabled(): Promise<boolean> {
	return cachedRead();
}

/**
 * Guard for mutation-handlers: throws when the community flag is off.
 *
 * Architectural choice: we don't have a dedicated `E_COMMUNITY_DISABLED`
 * code in the `ForumErrorCode` union (PRD §5 doesn't list one). Rather
 * than inventing one here and breaking the single-source-of-truth rule
 * (types.ts), we reuse `E_FTS_INDEX_UNAVAILABLE` — its copy ("service
 * kortstondig niet beschikbaar") communicates the right thing to the end
 * user. Handlers can override the user message via the `detail` field if
 * wanted; the code surfaces in telemetry.
 *
 * @note If Richard adds `E_COMMUNITY_DISABLED` to the enum, swap the
 * constant here — only one call site.
 */
export async function assertCommunityEnabled(): Promise<void> {
	const enabled = await isCommunityEnabled();
	if (!enabled) {
		throw new CommunityError("E_FTS_INDEX_UNAVAILABLE", {
			detail: "community.enabled=false (feature-flag)",
		});
	}
}
