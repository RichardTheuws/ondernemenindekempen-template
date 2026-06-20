/**
 * Domains whose feed items are unconditionally skipped at fetch-time.
 *
 * Use case: a syndicated source occasionally republishes content that is
 * spam, illegal, off-topic for the Kempen region, or duplicates a primary
 * source we already index directly. Add the domain (no protocol, no path —
 * just `example.com` or `sub.example.com`).
 *
 * Match is on the host of `externalUrl` and is suffix-based: an entry
 * "example.com" blocks "news.example.com" too. The list is intentionally
 * small and curated — for noisy feeds prefer pausing the source via the
 * admin UI.
 */
export const FEED_DOMAIN_BLACKLIST: readonly string[] = [];

/**
 * @returns true when `externalUrl` matches any blacklisted host suffix.
 */
export function isBlacklistedUrl(externalUrl: string | null | undefined): boolean {
	if (!externalUrl) return false;
	let host: string;
	try {
		host = new URL(externalUrl).hostname.toLowerCase();
	} catch {
		return false;
	}
	return FEED_DOMAIN_BLACKLIST.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
