/**
 * og:image fallback voor RSS/Atom-feeds zonder enclosure of media-tags.
 *
 * Strategie:
 *  1. HEAD-check (3s timeout) of de URL bereikbaar is. Veel slechte URLs filtert
 *     dit al weg zonder dat we een volledige body downloaden.
 *  2. GET (5s timeout) met expliciete User-Agent. Parse alleen <head> (we
 *     stoppen bij </head>) om geheugen te sparen.
 *  3. Zoek og:image of twitter:image, resolve relatieve paden tegen de origin.
 *  4. Cache het resultaat (incl. negatieve hits) voor 1 uur per URL — voorkomt
 *     dat herhaalde fetcher-runs telkens dezelfde HEAD/GET doen.
 *
 * Bij élke fout: return null. Geen throw — feeds blijven werken zonder image.
 */

const HEAD_TIMEOUT_MS = 3_000;
const GET_TIMEOUT_MS = 5_000;
const CACHE_TTL_MS = 60 * 60 * 1_000; // 1 hour
const USER_AGENT = "OidK-FeedFetcher/1.0";

interface CacheEntry {
	value: string | null;
	expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

/**
 * Reset the in-memory cache. For tests only — never used in production code.
 * @internal
 */
export function __resetOgImageCacheForTests(): void {
	cache.clear();
}

function withTimeout(ms: number): { signal: AbortSignal; cancel: () => void } {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), ms);
	return { signal: controller.signal, cancel: () => clearTimeout(timer) };
}

function resolveAbsolute(candidate: string, base: string): string | null {
	try {
		return new URL(candidate, base).toString();
	} catch {
		return null;
	}
}

function extractMetaImage(html: string): string | null {
	// Limit parse-window to <head> if present (saves regex work on big pages).
	const headEnd = html.search(/<\/head>/i);
	const haystack = headEnd > 0 ? html.slice(0, headEnd) : html.slice(0, 50_000);

	// Match <meta property="og:image" content="..."> with attrs in any order
	// and accept both single and double quotes.
	const patterns = [
		/<meta[^>]*\bproperty=["']og:image(?::secure_url)?["'][^>]*\bcontent=["']([^"']+)["']/i,
		/<meta[^>]*\bcontent=["']([^"']+)["'][^>]*\bproperty=["']og:image(?::secure_url)?["']/i,
		/<meta[^>]*\bname=["']twitter:image["'][^>]*\bcontent=["']([^"']+)["']/i,
		/<meta[^>]*\bcontent=["']([^"']+)["'][^>]*\bname=["']twitter:image["']/i,
	];

	for (const pattern of patterns) {
		const match = haystack.match(pattern);
		if (match?.[1]) return match[1].trim();
	}
	return null;
}

/**
 * Fetch the og:image (or twitter:image) for the given URL.
 *
 * @returns absolute image URL, or null if unavailable / error / timeout.
 */
export async function fetchOgImage(url: string): Promise<string | null> {
	if (!url) return null;

	const cached = cache.get(url);
	if (cached && cached.expiresAt > Date.now()) {
		return cached.value;
	}

	const result = await fetchOgImageUncached(url);
	cache.set(url, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
	return result;
}

async function fetchOgImageUncached(url: string): Promise<string | null> {
	// HEAD reachability check — many dead URLs fail here cheaply.
	try {
		const head = withTimeout(HEAD_TIMEOUT_MS);
		try {
			const headRes = await fetch(url, {
				method: "HEAD",
				signal: head.signal,
				headers: { "User-Agent": USER_AGENT },
				redirect: "follow",
			});
			if (!headRes.ok) {
				// Some servers reject HEAD with 405/403. Fall through to GET anyway.
				if (headRes.status !== 405 && headRes.status !== 403) return null;
			}
		} finally {
			head.cancel();
		}
	} catch {
		// Network/timeout — for HEAD we tolerate it and try GET (some hosts
		// drop HEAD silently). The GET below has its own timeout guard.
	}

	let html: string;
	try {
		const get = withTimeout(GET_TIMEOUT_MS);
		try {
			const res = await fetch(url, {
				method: "GET",
				signal: get.signal,
				headers: {
					"User-Agent": USER_AGENT,
					Accept: "text/html,application/xhtml+xml",
				},
				redirect: "follow",
			});
			if (!res.ok) return null;
			const ct = res.headers.get("content-type") ?? "";
			if (ct && !ct.includes("html") && !ct.includes("xml")) return null;
			html = await res.text();
		} finally {
			get.cancel();
		}
	} catch {
		return null;
	}

	const raw = extractMetaImage(html);
	if (!raw) return null;
	return resolveAbsolute(raw, url);
}
