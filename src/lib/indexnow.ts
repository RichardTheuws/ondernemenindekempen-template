/**
 * IndexNow helper — pings Bing/Yandex (and any IndexNow-compatible engine)
 * with a list of new/updated URLs so re-crawl happens within minutes
 * instead of days.
 *
 * Spec: https://www.indexnow.org/documentation
 *
 * Usage:
 *   await pingIndexNow([
 *     "https://www.ondernemenindekempen.nl/nieuws/foo",
 *     "https://www.ondernemenindekempen.nl/kennisbank/bar",
 *   ]);
 *
 * Configuration:
 * - `INDEXNOW_KEY`: secret key registered with IndexNow (string of 8-128
 *   hex chars). The key file MUST be reachable at
 *   `https://www.ondernemenindekempen.nl/<key>.txt` containing only the key.
 *   Place it in `public/<key>.txt` so Next.js serves it as a static asset.
 *   See § "Setup" at the bottom of this file.
 *
 * If `INDEXNOW_KEY` is missing, the function logs a warning and returns
 * `{ok: false}` — it never throws so the publish flow can call it
 * unconditionally.
 *
 * Setup (one-time, manual):
 *   1. Generate a key: `openssl rand -hex 16` → e.g. `a1b2c3...`
 *   2. Add `INDEXNOW_KEY=a1b2c3...` to `.env` and the production env_file.
 *   3. Create `public/a1b2c3...txt` containing only `a1b2c3...` (no
 *      trailing newline). Commit it.
 *   4. Verify: `curl https://www.ondernemenindekempen.nl/a1b2c3...txt`
 *      should return the key.
 */

const INDEXNOW_HOST = "www.ondernemenindekempen.nl";
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

export interface PingIndexNowResult {
	ok: boolean;
	status: number;
	/** Reason when `ok=false`. Free-form for logging. */
	reason?: string;
}

/**
 * POST a batch of URLs to IndexNow. Maximum 10,000 URLs per request per
 * spec; we don't enforce that here — callers are expected to send small
 * batches (1-50 URLs). Empty input is a no-op (returns `{ok:false}`).
 */
export async function pingIndexNow(urls: string[]): Promise<PingIndexNowResult> {
	if (!urls || urls.length === 0) {
		return { ok: false, status: 0, reason: "no urls" };
	}

	const key = process.env.INDEXNOW_KEY;
	if (!key) {
		console.warn("[indexnow] INDEXNOW_KEY not set — skipping ping");
		return { ok: false, status: 0, reason: "INDEXNOW_KEY not set" };
	}

	const body = {
		host: INDEXNOW_HOST,
		key,
		keyLocation: `https://${INDEXNOW_HOST}/${key}.txt`,
		urlList: urls,
	};

	try {
		const res = await fetch(INDEXNOW_ENDPOINT, {
			method: "POST",
			headers: {
				"Content-Type": "application/json; charset=utf-8",
				Accept: "application/json",
			},
			body: JSON.stringify(body),
		});
		// 200 = accepted; 202 = accepted (some engines); 422 = key/host
		// mismatch (configuration error); 429 = throttled; 4xx/5xx else.
		const ok = res.status >= 200 && res.status < 300;
		if (!ok) {
			console.warn(`[indexnow] ping returned status ${res.status}`);
		}
		return { ok, status: res.status };
	} catch (err) {
		const reason = err instanceof Error ? err.message : String(err);
		console.warn(`[indexnow] ping failed: ${reason}`);
		return { ok: false, status: 0, reason };
	}
}
