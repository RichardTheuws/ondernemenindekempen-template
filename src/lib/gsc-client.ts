import crypto from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { sqlite } from "@/lib/db";

/**
 * Google Search Console (and future Bing) search-analytics client.
 *
 * Auth: a service-account JWT signed with node:crypto (no external dependency),
 * exchanged for a short-lived OAuth token. Data is ingested into
 * gsc_queries_daily / gsc_pages_daily (provider-discriminated) and read back by
 * the /admin/statistieken/zoekvindbaarheid tab.
 *
 * Zero-touch config: drop the service-account JSON at GSC_SERVICE_ACCOUNT_PATH
 * (default /app/secrets/gsc-service-account.json, mounted read-only via
 * docker-compose) and optionally set GSC_PROPERTY. No key → isGscConfigured()
 * is false → the tab shows a friendly "nog niet gekoppeld" state, never crashes.
 *
 * Setup: docs/seo/gsc-service-account-setup.md
 */

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SA_PATH = process.env.GSC_SERVICE_ACCOUNT_PATH ?? "/app/secrets/gsc-service-account.json";
const OAUTH_PATH = process.env.GSC_OAUTH_PATH ?? "/app/secrets/gsc-oauth.json";
const PROPERTY = process.env.GSC_PROPERTY ?? "sc-domain:ondernemenindekempen.nl";
const PROVIDER = "gsc";
const FRESH_MAX_AGE_SEC = 21600; // 6h
const RETRY_BACKOFF_SEC = 600; // don't re-attempt a failing ingest more than ~once/10min
const DATA_LAG_DAYS = 2; // GSC finalises data ~2 days late

type SaKey = { client_email: string; private_key: string };
type OAuthCfg = { client_id: string; client_secret: string; refresh_token: string };

export type GscRow = {
	key: string;
	clicks: number;
	impressions: number;
	ctr: number;
	position: number;
};

export type GscOverview = {
	configured: boolean;
	hasData: boolean;
	lastRunAt: number | null;
	lastStatus: string | null;
	lastMessage: string | null;
	rangeLabel: string;
	totals: { clicks: number; impressions: number; ctr: number; position: number };
	topQueries: GscRow[];
	topPages: GscRow[];
	weekly: Array<{ week: string; clicks: number; impressions: number }>;
};

let cachedKey: SaKey | null = null;
let cachedOAuth: OAuthCfg | null | undefined;
let cachedToken: { token: string; exp: number } | null = null;

function loadKey(): SaKey | null {
	if (cachedKey) return cachedKey;
	if (!existsSync(SA_PATH)) return null;
	try {
		const raw = JSON.parse(readFileSync(SA_PATH, "utf8")) as Partial<SaKey>;
		if (!raw.client_email || !raw.private_key) return null;
		cachedKey = { client_email: raw.client_email, private_key: raw.private_key };
		return cachedKey;
	} catch {
		return null;
	}
}

function loadOAuth(): OAuthCfg | null {
	if (cachedOAuth !== undefined) return cachedOAuth;
	if (!existsSync(OAUTH_PATH)) {
		cachedOAuth = null;
		return null;
	}
	try {
		const raw = JSON.parse(readFileSync(OAUTH_PATH, "utf8")) as Partial<OAuthCfg>;
		if (!raw.client_id || !raw.client_secret || !raw.refresh_token) {
			cachedOAuth = null;
			return null;
		}
		cachedOAuth = {
			client_id: raw.client_id,
			client_secret: raw.client_secret,
			refresh_token: raw.refresh_token,
		};
		return cachedOAuth;
	} catch {
		cachedOAuth = null;
		return null;
	}
}

export function isGscConfigured(): boolean {
	return (loadOAuth() !== null || loadKey() !== null) && PROPERTY.length > 0;
}

function b64url(input: string | Record<string, unknown>): string {
	const s = typeof input === "string" ? input : JSON.stringify(input);
	return Buffer.from(s).toString("base64url");
}

async function getAccessToken(): Promise<string | null> {
	const now = Math.floor(Date.now() / 1000);
	if (cachedToken && cachedToken.exp > now + 60) return cachedToken.token;

	// Preferred path: OAuth refresh-token of the property owner's own Google
	// account. Works even when a service account can't be added as a GSC user
	// (e.g. Workspace org restriction).
	const oauth = loadOAuth();
	if (oauth) {
		const res = await fetch(TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				grant_type: "refresh_token",
				refresh_token: oauth.refresh_token,
				client_id: oauth.client_id,
				client_secret: oauth.client_secret,
			}),
		});
		if (!res.ok) return null;
		const json = (await res.json()) as { access_token?: string; expires_in?: number };
		if (!json.access_token) return null;
		cachedToken = { token: json.access_token, exp: now + (json.expires_in ?? 3600) };
		return cachedToken.token;
	}

	// Fallback path: service-account JWT.
	const key = loadKey();
	if (!key) return null;
	const claim = { iss: key.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 };
	const unsigned = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url(claim)}`;
	const signature = crypto
		.createSign("RSA-SHA256")
		.update(unsigned)
		.sign(key.private_key)
		.toString("base64url");
	const res = await fetch(TOKEN_URL, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
			assertion: `${unsigned}.${signature}`,
		}),
	});
	if (!res.ok) return null;
	const json = (await res.json()) as { access_token?: string; expires_in?: number };
	if (!json.access_token) return null;
	cachedToken = { token: json.access_token, exp: now + (json.expires_in ?? 3600) };
	return cachedToken.token;
}

type ApiRow = {
	keys: string[];
	clicks: number;
	impressions: number;
	ctr: number;
	position: number;
};

async function querySearchAnalytics(
	token: string,
	dimensions: string[],
	startDate: string,
	endDate: string,
	rowLimit: number,
): Promise<ApiRow[]> {
	const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
		PROPERTY,
	)}/searchAnalytics/query`;
	const res = await fetch(url, {
		method: "POST",
		headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
		body: JSON.stringify({ startDate, endDate, dimensions, rowLimit }),
	});
	if (!res.ok) throw new Error(`GSC API ${res.status}: ${(await res.text()).slice(0, 200)}`);
	const json = (await res.json()) as { rows?: ApiRow[] };
	return json.rows ?? [];
}

/** Pure: the [startDate, endDate] window to query, honouring the 2-day data lag. */
export function gscDateWindow(
	days: number,
	now: Date = new Date(),
): { startDate: string; endDate: string } {
	const end = new Date(now);
	end.setUTCDate(end.getUTCDate() - DATA_LAG_DAYS);
	const start = new Date(end);
	start.setUTCDate(start.getUTCDate() - (days - 1));
	const iso = (d: Date) => d.toISOString().slice(0, 10);
	return { startDate: iso(start), endDate: iso(end) };
}

type IngestState = {
	lastRunAt: number | null;
	lastStatus: string | null;
	lastMessage: string | null;
	lastDataDate: string | null;
};

function getState(database: typeof sqlite = sqlite): IngestState {
	const row = database
		.prepare(
			"SELECT last_run_at, last_status, last_message, last_data_date FROM gsc_ingest_state WHERE provider = ?",
		)
		.get(PROVIDER) as
		| {
				last_run_at: number;
				last_status: string;
				last_message: string;
				last_data_date: string | null;
		  }
		| undefined;
	return row
		? {
				lastRunAt: row.last_run_at,
				lastStatus: row.last_status,
				lastMessage: row.last_message,
				lastDataDate: row.last_data_date,
			}
		: { lastRunAt: null, lastStatus: null, lastMessage: null, lastDataDate: null };
}

function setState(status: string, message: string | null, dataDate: string | null): void {
	sqlite
		.prepare(
			`INSERT INTO gsc_ingest_state (provider, last_run_at, last_status, last_message, last_data_date)
			 VALUES (?, ?, ?, ?, ?)
			 ON CONFLICT(provider) DO UPDATE SET
			   last_run_at = excluded.last_run_at,
			   last_status = excluded.last_status,
			   last_message = excluded.last_message,
			   last_data_date = COALESCE(excluded.last_data_date, gsc_ingest_state.last_data_date)`,
		)
		.run(PROVIDER, Math.floor(Date.now() / 1000), status, message, dataDate);
}

/** Fetch query + page search-analytics for the last `days` and upsert per day. */
export async function ingestGsc(
	days = 90,
): Promise<{ ok: boolean; rows: number; message: string }> {
	const token = await getAccessToken();
	if (!token) {
		setState("error", "geen geldige service-account-key gevonden", null);
		return { ok: false, rows: 0, message: "geen geldige key" };
	}
	const { startDate, endDate } = gscDateWindow(days);
	try {
		const [queryRows, pageRows, totalRows] = await Promise.all([
			querySearchAnalytics(token, ["date", "query"], startDate, endDate, 5000),
			querySearchAnalytics(token, ["date", "page"], startDate, endDate, 5000),
			// Date-only dimension = exact, un-capped daily site totals (the top-5000
			// query/page rows would undercount totals when summed).
			querySearchAnalytics(token, ["date"], startDate, endDate, 1000),
		]);
		const now = Math.floor(Date.now() / 1000);
		const upQ = sqlite.prepare(
			`INSERT INTO gsc_queries_daily (provider, date, query, clicks, impressions, ctr, position, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT(provider, date, query) DO UPDATE SET
			   clicks = excluded.clicks, impressions = excluded.impressions,
			   ctr = excluded.ctr, position = excluded.position`,
		);
		const upP = sqlite.prepare(
			`INSERT INTO gsc_pages_daily (provider, date, page, clicks, impressions, ctr, position, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT(provider, date, page) DO UPDATE SET
			   clicks = excluded.clicks, impressions = excluded.impressions,
			   ctr = excluded.ctr, position = excluded.position`,
		);
		const upT = sqlite.prepare(
			`INSERT INTO gsc_totals_daily (provider, date, clicks, impressions, ctr, position, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT(provider, date) DO UPDATE SET
			   clicks = excluded.clicks, impressions = excluded.impressions,
			   ctr = excluded.ctr, position = excluded.position`,
		);
		const run = sqlite.transaction(() => {
			for (const r of queryRows)
				upQ.run(PROVIDER, r.keys[0], r.keys[1], r.clicks, r.impressions, r.ctr, r.position, now);
			for (const r of pageRows)
				upP.run(PROVIDER, r.keys[0], r.keys[1], r.clicks, r.impressions, r.ctr, r.position, now);
			for (const r of totalRows)
				upT.run(PROVIDER, r.keys[0], r.clicks, r.impressions, r.ctr, r.position, now);
		});
		run();
		setState(
			"ok",
			`${queryRows.length} query-rijen, ${pageRows.length} pagina-rijen, ${totalRows.length} dag-totalen`,
			endDate,
		);
		return { ok: true, rows: queryRows.length + pageRows.length, message: "ok" };
	} catch (error) {
		setState("error", String((error as Error).message).slice(0, 300), null);
		return { ok: false, rows: 0, message: String((error as Error).message) };
	}
}

/** Ingest only if the last run is stale. Never throws — safe to call on render. */
export async function ensureGscFresh(maxAgeSec = FRESH_MAX_AGE_SEC): Promise<void> {
	if (!isGscConfigured()) return;
	const { lastRunAt, lastStatus } = getState();
	const now = Math.floor(Date.now() / 1000);
	if (lastRunAt && lastStatus === "ok" && now - lastRunAt < maxAgeSec) return;
	// A failing/empty run is retried, but not on every single render.
	if (lastRunAt && now - lastRunAt < RETRY_BACKOFF_SEC) return;
	try {
		await ingestGsc();
	} catch {
		/* setState already recorded the failure; never break the admin page */
	}
}

export function getGscOverview(days = 28, database: typeof sqlite = sqlite): GscOverview {
	const { startDate, endDate } = gscDateWindow(days);
	const state = getState(database);
	const totals = database
		.prepare(
			`SELECT COALESCE(SUM(clicks),0) clicks, COALESCE(SUM(impressions),0) impressions,
			   CASE WHEN SUM(impressions) > 0 THEN SUM(position*impressions)/SUM(impressions) ELSE 0 END position
			 FROM gsc_totals_daily WHERE provider = ? AND date >= ? AND date <= ?`,
		)
		.get(PROVIDER, startDate, endDate) as {
		clicks: number;
		impressions: number;
		position: number;
	};
	const ctr = totals.impressions > 0 ? totals.clicks / totals.impressions : 0;
	const topQueries = database
		.prepare(
			`SELECT query key, SUM(clicks) clicks, SUM(impressions) impressions,
			   CASE WHEN SUM(impressions) > 0 THEN CAST(SUM(clicks) AS REAL)/SUM(impressions) ELSE 0 END ctr,
			   CASE WHEN SUM(impressions) > 0 THEN SUM(position*impressions)/SUM(impressions) ELSE 0 END position
			 FROM gsc_queries_daily WHERE provider = ? AND date >= ? AND date <= ?
			 GROUP BY query ORDER BY clicks DESC, impressions DESC LIMIT 25`,
		)
		.all(PROVIDER, startDate, endDate) as GscRow[];
	const topPages = database
		.prepare(
			`SELECT page key, SUM(clicks) clicks, SUM(impressions) impressions,
			   CASE WHEN SUM(impressions) > 0 THEN CAST(SUM(clicks) AS REAL)/SUM(impressions) ELSE 0 END ctr,
			   CASE WHEN SUM(impressions) > 0 THEN SUM(position*impressions)/SUM(impressions) ELSE 0 END position
			 FROM gsc_pages_daily WHERE provider = ? AND date >= ? AND date <= ?
			 GROUP BY page ORDER BY clicks DESC, impressions DESC LIMIT 25`,
		)
		.all(PROVIDER, startDate, endDate) as GscRow[];
	const weekly = database
		.prepare(
			`SELECT strftime('%Y-W%W', date) week, SUM(clicks) clicks, SUM(impressions) impressions
			 FROM gsc_totals_daily WHERE provider = ? AND date >= ? AND date <= ?
			 GROUP BY week ORDER BY week`,
		)
		.all(PROVIDER, startDate, endDate) as Array<{
		week: string;
		clicks: number;
		impressions: number;
	}>;
	return {
		configured: isGscConfigured(),
		hasData: totals.impressions > 0 || topQueries.length > 0,
		lastRunAt: state.lastRunAt,
		lastStatus: state.lastStatus,
		lastMessage: state.lastMessage,
		rangeLabel: `${startDate} – ${endDate}`,
		totals: {
			clicks: totals.clicks,
			impressions: totals.impressions,
			ctr,
			position: totals.position,
		},
		topQueries,
		topPages,
		weekly,
	};
}
