import { createHash } from "node:crypto";
import { sqlite } from "@/lib/db";
import { headers } from "next/headers";

// LLM crawler User-Agent patterns (these ARE bots but we want to TRACK them)
const LLM_CRAWLERS =
	/ChatGPT-User|GPTBot|ClaudeBot|Claude-Web|anthropic-ai|PerplexityBot|Applebot-Extended|Google-Extended|cohere-ai|Bytespider|CCBot|meta-externalagent|FacebookBot/i;

// Traditional bots we want to SKIP entirely (not track)
const SKIP_BOTS =
	/googlebot|bingbot|yandex|baidu|duckduckbot|slurp|facebookexternalhit|linkedinbot|twitterbot|whatsapp|telegram|preview|crawler|spider|wget|curl|python-requests|java\/|okhttp|ahrefsbot|semrushbot|dotbot|mj12bot|petalbot/i;

// Known LLM platform referrer domains (human users coming FROM these platforms)
const LLM_REFERRERS = [
	"chatgpt.com",
	"chat.openai.com",
	"claude.ai",
	"perplexity.ai",
	"gemini.google.com",
	"copilot.microsoft.com",
	"you.com",
	"poe.com",
	"phind.com",
	"bard.google.com",
];

// Search engine referrer domains
const SEARCH_REFERRERS = [
	"google.com",
	"google.nl",
	"google.be",
	"bing.com",
	"duckduckgo.com",
	"yahoo.com",
	"ecosia.org",
];

// Social media referrer domains
const SOCIAL_REFERRERS = [
	"facebook.com",
	"m.facebook.com",
	"linkedin.com",
	"twitter.com",
	"x.com",
	"t.co",
	"reddit.com",
	"instagram.com",
	"tiktok.com",
];

// Email-tracker referrer patterns (mail-link-rewriters that proxy clicks).
// These are mail-platform infrastructure, not human referrals.
const EMAIL_TRACKER_REFERRERS = [
	"awstrack.me", // AWS SES click-tracking
	"pstmrk.it", // Postmark
	"sendgrid.net",
	"mailgun.org",
	"mandrillapp.com",
	"campaign-archive.com", // Mailchimp
	"list-manage.com", // Mailchimp lists
	"sg.t.email", // SendGrid alt
];

// Path patterns that mail-clients/security-scanners prefetch (magic-link flows).
// Hits without language + without referrer on these paths are almost always
// email-prefetchers, not real humans (real recipients have Accept-Language).
const CLAIM_LINK_PATHS = ["/profiel-claimen", "/claim/", "/uitnodiging/", "/inloggen/magic"];

/**
 * Classify the traffic source based on User-Agent, referrer, language, and path.
 * Exported for use in retroactive classification scripts.
 *
 * Returned categories:
 *   - llm_crawler:    bot UA from known LLM providers (track for indexering signal)
 *   - llm_referral:   human coming from chatgpt.com / claude.ai / perplexity / etc.
 *   - email_tracking: mail-platform link-rewriter (awstrack.me etc.) — not human
 *   - email_prefetch: mail-client/security-scanner pre-loading magic-link — not human
 *   - search:         human from search engine (google/bing/duckduckgo/etc.)
 *   - social:         human from social media (facebook/linkedin/etc.)
 *   - referral:       human from other website (typed URL)
 *   - suspected_llm:  unidentified bot (no referrer, no language, deep page)
 *   - direct:         human typing URL or clicking from Dutch context (default)
 */
export function classifyTrafficSource(
	ua: string,
	referrer: string | null,
	language: string | null,
	path: string,
): string {
	// 1. LLM crawler (bot UA from known LLM providers)
	if (LLM_CRAWLERS.test(ua)) return "llm_crawler";

	// 2. Email-tracker referrer (mail-platform proxying clicks)
	if (referrer && EMAIL_TRACKER_REFERRERS.some((d) => referrer.includes(d))) {
		return "email_tracking";
	}

	// 3. Known LLM referral (human coming from chatgpt.com etc.)
	if (referrer && LLM_REFERRERS.some((r) => referrer.includes(r))) return "llm_referral";

	// 4. Search engine referral
	if (referrer && SEARCH_REFERRERS.some((r) => referrer.includes(r))) return "search";

	// 5. Social media referral
	if (referrer && SOCIAL_REFERRERS.some((r) => referrer.includes(r))) return "social";

	// 6. Other known referrer
	if (referrer) return "referral";

	// === No referrer below this point — heuristic bot detection ===

	// 7. Email-prefetch pattern: claim-link path + no Accept-Language.
	// Mail security scanners follow magic-links to verify they're not phishing,
	// stripping referrer + language. Real humans clicking magic-links from a
	// browser-rendered email keep their Accept-Language header.
	const isClaimPath = CLAIM_LINK_PATHS.some((p) => path.startsWith(p));
	if (!language && isClaimPath) return "email_prefetch";

	// 8. No language + no referrer — generic bot signal (non-prefetch paths)
	if (!language) return "suspected_llm";

	// 9. Non-Dutch language on a deep page = likely LLM user or international bot
	const isDeepPage = path !== "/" && !path.startsWith("/bedrijvengids?") && path.includes("/");
	if (!language.startsWith("nl") && isDeepPage) return "suspected_llm";

	// 10. Default: Dutch-speaking user, no referrer (typed URL or bookmark)
	return "direct";
}

/**
 * Track a page view. Fire-and-forget, never throws.
 */
export async function trackPageView(
	path: string,
	entityType?: "business" | "article",
	entityId?: number,
): Promise<void> {
	try {
		const headerList = await headers();
		const ua = headerList.get("user-agent") ?? "";

		// Honour Global Privacy Control: a visitor sending Sec-GPC: 1 has opted out
		// of tracking/sharing. We skip the pageview entirely — even though our
		// analytics are already cookieless and IP-less, respecting GPC is part of
		// the transparency stance documented in /privacy.
		if (headerList.get("sec-gpc") === "1") return;

		// Check if this is an LLM crawler (we DO want to track these)
		const isLlmCrawler = LLM_CRAWLERS.test(ua);

		// Filter traditional bots — but let LLM crawlers through
		if (!isLlmCrawler && SKIP_BOTS.test(ua)) return;

		const referrer = extractDomain(headerList.get("referer"));
		const deviceType = detectDeviceType(ua);
		const language = extractLanguage(headerList.get("accept-language"));
		const sessionHash = generateSessionHash(headerList);
		const trafficSource = classifyTrafficSource(ua, referrer, language, path);

		sqlite
			.prepare(
				"INSERT INTO page_views (path, entity_type, entity_id, referrer, device_type, language, session_hash, traffic_source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
			)
			.run(
				path,
				entityType ?? null,
				entityId ?? null,
				referrer,
				deviceType,
				language,
				sessionHash,
				trafficSource,
			);
	} catch {
		// Fire-and-forget: never block page rendering
	}
}

/**
 * Track a search query. Fire-and-forget.
 */
export function trackSearchQuery(
	query: string,
	resultCount: number,
	source: "instant" | "bedrijvengids" = "instant",
): void {
	try {
		sqlite
			.prepare("INSERT INTO search_queries (query, result_count, source) VALUES (?, ?, ?)")
			.run(query, resultCount, source);
	} catch {
		// Fire-and-forget
	}
}

/**
 * Aggregate daily analytics for a given date (YYYY-MM-DD).
 * Idempotent: will overwrite existing row for that date.
 */
export function aggregateDaily(date: string): void {
	const startOfDay = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 1000);
	const endOfDay = startOfDay + 86400;

	const stats = sqlite
		.prepare(
			`SELECT
        COUNT(*) as total_views,
        COUNT(DISTINCT session_hash) as unique_sessions,
        SUM(CASE WHEN entity_type = 'business' THEN 1 ELSE 0 END) as business_views
      FROM page_views WHERE created_at >= ? AND created_at < ?`,
		)
		.get(startOfDay, endOfDay) as {
		total_views: number;
		unique_sessions: number;
		business_views: number;
	};

	const searchCount = sqlite
		.prepare(
			"SELECT COUNT(*) as count FROM search_queries WHERE created_at >= ? AND created_at < ?",
		)
		.get(startOfDay, endOfDay) as { count: number };

	const topPages = sqlite
		.prepare(
			`SELECT path, COUNT(*) as views FROM page_views
      WHERE created_at >= ? AND created_at < ?
      GROUP BY path ORDER BY views DESC LIMIT 10`,
		)
		.all(startOfDay, endOfDay) as Array<{ path: string; views: number }>;

	const topReferrers = sqlite
		.prepare(
			`SELECT referrer, COUNT(*) as views FROM page_views
      WHERE created_at >= ? AND created_at < ? AND referrer IS NOT NULL AND referrer != ''
      GROUP BY referrer ORDER BY views DESC LIMIT 10`,
		)
		.all(startOfDay, endOfDay) as Array<{ referrer: string; views: number }>;

	const devices = sqlite
		.prepare(
			`SELECT device_type, COUNT(*) as count FROM page_views
      WHERE created_at >= ? AND created_at < ?
      GROUP BY device_type`,
		)
		.all(startOfDay, endOfDay) as Array<{ device_type: string; count: number }>;

	const deviceBreakdown: Record<string, number> = {};
	for (const d of devices) {
		deviceBreakdown[d.device_type ?? "unknown"] = d.count;
	}

	const trafficSources = sqlite
		.prepare(
			`SELECT traffic_source, COUNT(*) as count FROM page_views
      WHERE created_at >= ? AND created_at < ?
      GROUP BY traffic_source`,
		)
		.all(startOfDay, endOfDay) as Array<{ traffic_source: string; count: number }>;

	const trafficBreakdown: Record<string, number> = {};
	for (const t of trafficSources) {
		trafficBreakdown[t.traffic_source ?? "direct"] = t.count;
	}

	sqlite
		.prepare(
			`INSERT OR REPLACE INTO analytics_daily
      (date, total_views, unique_sessions, business_views, search_count, top_pages, top_referrers, device_breakdown, traffic_sources)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.run(
			date,
			stats.total_views,
			stats.unique_sessions,
			stats.business_views,
			searchCount.count,
			JSON.stringify(topPages),
			JSON.stringify(topReferrers),
			JSON.stringify(deviceBreakdown),
			JSON.stringify(trafficBreakdown),
		);
}

/**
 * Ensure yesterday's analytics are aggregated (call on dashboard load).
 */
export function ensureYesterdayAggregated(): void {
	const yesterday = new Date();
	yesterday.setDate(yesterday.getDate() - 1);
	const dateStr = yesterday.toISOString().split("T")[0];

	const existing = sqlite.prepare("SELECT id FROM analytics_daily WHERE date = ?").get(dateStr) as
		| { id: number }
		| undefined;

	if (!existing) {
		aggregateDaily(dateStr);
	}
}

/**
 * Purge old raw data beyond retention period.
 * page_views: 90 days, search_queries: 180 days,
 * web_vitals_raw: 7 days (aggregates blijven 90 dagen)
 * Also cleans up expired sessions and reset codes.
 */
export function purgeOldData(): void {
	const now = Math.floor(Date.now() / 1000);
	const sevenDaysAgo = now - 7 * 86400;
	const ninetyDaysAgo = now - 90 * 86400;
	const oneEightyDaysAgo = now - 180 * 86400;

	sqlite.prepare("DELETE FROM page_views WHERE created_at < ?").run(ninetyDaysAgo);
	sqlite.prepare("DELETE FROM search_queries WHERE created_at < ?").run(oneEightyDaysAgo);
	try {
		sqlite.prepare("DELETE FROM web_vitals_raw WHERE created_at < ?").run(sevenDaysAgo);
		sqlite.prepare("DELETE FROM web_vitals_daily WHERE created_at < ?").run(ninetyDaysAgo);
	} catch {
		// Tabel bestaat misschien nog niet — geen probleem.
	}

	// Clean up old login attempts (24 hours)
	const oneDayAgo = now - 86400;
	try {
		sqlite.prepare("DELETE FROM profile_login_attempts WHERE attempted_at < ?").run(oneDayAgo);
	} catch {
		// Table might not exist yet
	}

	// Clean up expired sessions
	try {
		sqlite.prepare("DELETE FROM admin_sessions WHERE expires_at < unixepoch()").run();
	} catch {
		// Table might not exist yet
	}
	try {
		sqlite.prepare("DELETE FROM profile_sessions WHERE expires_at < unixepoch()").run();
	} catch {
		// Table might not exist yet
	}

	// Clean up expired reset codes (15min expiry, but clean anything older than now)
	try {
		sqlite.prepare("DELETE FROM admin_reset_codes WHERE expires_at < ?").run(now);
	} catch {
		// Table might not exist yet
	}
	try {
		sqlite.prepare("DELETE FROM password_reset_codes WHERE expires_at < ?").run(now);
	} catch {
		// Table might not exist yet
	}
}

// --- Traffic source stats ---

export interface TrafficSourceStats {
	source: string;
	count: number;
	percentage: number;
}

/**
 * Get traffic source breakdown for the last N days.
 */
export function getTrafficSourceBreakdown(days: number): TrafficSourceStats[] {
	const cutoff = Math.floor(Date.now() / 1000) - days * 86400;

	const rows = sqlite
		.prepare(
			`SELECT traffic_source, COUNT(*) as count FROM page_views
      WHERE created_at >= ?
      GROUP BY traffic_source
      ORDER BY count DESC`,
		)
		.all(cutoff) as Array<{ traffic_source: string | null; count: number }>;

	const total = rows.reduce((sum, r) => sum + r.count, 0);
	if (total === 0) return [];

	return rows.map((r) => ({
		source: r.traffic_source ?? "direct",
		count: r.count,
		percentage: Math.round((r.count / total) * 1000) / 10,
	}));
}

// --- Internal helpers ---

function extractDomain(referer: string | null): string | null {
	if (!referer) return null;
	try {
		const url = new URL(referer);
		// Don't track own domain as referrer
		if (url.hostname.includes("ondernemenindekempen.nl")) return null;
		return url.hostname;
	} catch {
		return null;
	}
}

function detectDeviceType(ua: string): string {
	if (/tablet|ipad/i.test(ua)) return "tablet";
	if (/mobile|android|iphone/i.test(ua)) return "mobile";
	return "desktop";
}

function extractLanguage(acceptLanguage: string | null): string | null {
	if (!acceptLanguage) return null;
	// Extract first language tag (e.g., "nl-NL" from "nl-NL,nl;q=0.9,en;q=0.8")
	const match = acceptLanguage.match(/^([a-zA-Z]{2}(?:-[a-zA-Z]{2})?)/);
	return match?.[1] ?? null;
}

function generateSessionHash(headerList: Headers): string {
	const ip = headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const ua = headerList.get("user-agent") ?? "";
	const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD — rotates daily

	return createHash("sha256").update(`${ip}|${ua}|${date}`).digest("hex").slice(0, 16);
}
