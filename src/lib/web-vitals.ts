import { sqlite } from "@/lib/db";

export type WebVitalMetric = "LCP" | "INP" | "CLS" | "TTFB";
export type WebVitalRating = "good" | "needs-improvement" | "poor";

export const WEB_VITAL_METRICS: readonly WebVitalMetric[] = ["LCP", "INP", "CLS", "TTFB"] as const;

// Sanity-bounds for incoming beacon-values. Buiten deze ranges = sturen we weg,
// is een misvormde of vijandige payload. ms-eenheid behalve CLS (unitless).
const SANITY_BOUNDS: Record<WebVitalMetric, { min: number; max: number }> = {
	LCP: { min: 0, max: 60000 },
	INP: { min: 0, max: 60000 },
	CLS: { min: 0, max: 10 },
	TTFB: { min: 0, max: 60000 },
};

/**
 * Normaliseer een URL-pad tot een route-pattern, zodat we per route-type
 * aggregeren in plaats van per individuele slug. Dit voorkomt dat 32k
 * bedrijfspagina's elk hun eigen aggregate-rij krijgen.
 */
export function routePattern(path: string): string {
	if (path === "/") return "home";
	if (path.startsWith("/bedrijven/")) return "business_detail";
	if (path.startsWith("/bedrijvengids")) return "directory";
	if (path.startsWith("/categorieen/")) return "category";
	if (path.startsWith("/regio/")) return "region";
	if (path.startsWith("/artikelen/")) return "article";
	if (path.startsWith("/forum/")) return "forum";
	if (path.startsWith("/markt/")) return "marketplace";
	if (path.startsWith("/profiel-claimen") || path.startsWith("/claim/")) return "claim_flow";
	if (path.startsWith("/inloggen")) return "login";
	if (path.startsWith("/registreren")) return "register";
	if (path.startsWith("/profiel/")) return "profile";
	if (path.startsWith("/admin")) return "admin";
	if (path === "/over") return "page_over";
	if (path === "/contact") return "page_contact";
	if (path === "/privacy") return "page_privacy";
	if (path === "/ontwikkeling") return "page_ontwikkeling";
	return "other";
}

export function isValidMetric(m: string): m is WebVitalMetric {
	return WEB_VITAL_METRICS.includes(m as WebVitalMetric);
}

export function isValidRating(r: string): r is WebVitalRating {
	return r === "good" || r === "needs-improvement" || r === "poor";
}

export function isValueInBounds(metric: WebVitalMetric, value: number): boolean {
	if (!Number.isFinite(value)) return false;
	const b = SANITY_BOUNDS[metric];
	return value >= b.min && value <= b.max;
}

interface RecordInput {
	path: string;
	metric: WebVitalMetric;
	value: number;
	rating: WebVitalRating;
	deviceType?: string | null;
	sessionHash?: string | null;
}

/**
 * Insert één Web Vitals event. Fire-and-forget — gooit nooit.
 */
export function recordWebVital(input: RecordInput): void {
	try {
		const pattern = routePattern(input.path);
		sqlite
			.prepare(
				`INSERT INTO web_vitals_raw
				 (path, route_pattern, metric, value, rating, device_type, session_hash)
				 VALUES (?, ?, ?, ?, ?, ?, ?)`,
			)
			.run(
				input.path,
				pattern,
				input.metric,
				input.value,
				input.rating,
				input.deviceType ?? null,
				input.sessionHash ?? null,
			);
	} catch {
		// Tabel kan ontbreken in dev; geen reden om de request te falen.
	}
}

interface DailyRow {
	route_pattern: string;
	metric: string;
	samples: number;
	p50: number | null;
	p75: number | null;
	p95: number | null;
	good_count: number;
	needs_improvement_count: number;
	poor_count: number;
}

function percentile(sorted: number[], p: number): number | null {
	if (sorted.length === 0) return null;
	const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
	return sorted[idx];
}

/**
 * Aggregeer raw events van één dag (YYYY-MM-DD) naar web_vitals_daily.
 * Idempotent — overschrijft bestaande rijen voor die datum.
 */
export function aggregateWebVitalsDaily(date: string): void {
	const startOfDay = Math.floor(new Date(`${date}T00:00:00Z`).getTime() / 1000);
	const endOfDay = startOfDay + 86400;

	const rows = sqlite
		.prepare(
			`SELECT route_pattern, metric, value, rating
			 FROM web_vitals_raw
			 WHERE created_at >= ? AND created_at < ?`,
		)
		.all(startOfDay, endOfDay) as Array<{
		route_pattern: string;
		metric: string;
		value: number;
		rating: string;
	}>;

	const grouped = new Map<string, { values: number[]; good: number; ni: number; poor: number }>();
	for (const r of rows) {
		const key = `${r.route_pattern}|${r.metric}`;
		let g = grouped.get(key);
		if (!g) {
			g = { values: [], good: 0, ni: 0, poor: 0 };
			grouped.set(key, g);
		}
		g.values.push(r.value);
		if (r.rating === "good") g.good++;
		else if (r.rating === "needs-improvement") g.ni++;
		else if (r.rating === "poor") g.poor++;
	}

	// Wis bestaande rijen voor deze datum (overwrite-pattern)
	sqlite.prepare("DELETE FROM web_vitals_daily WHERE date = ?").run(date);

	const insert = sqlite.prepare(
		`INSERT INTO web_vitals_daily
		 (date, route_pattern, metric, samples, p50, p75, p95,
		  good_count, needs_improvement_count, poor_count)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
	);

	for (const [key, g] of grouped.entries()) {
		const [pattern, metric] = key.split("|");
		const sorted = [...g.values].sort((a, b) => a - b);
		insert.run(
			date,
			pattern,
			metric,
			g.values.length,
			percentile(sorted, 50),
			percentile(sorted, 75),
			percentile(sorted, 95),
			g.good,
			g.ni,
			g.poor,
		);
	}
}

/**
 * Zorg dat gisteren's web-vitals aggregaat bestaat. Aanroepbaar op page-load.
 */
export function ensureYesterdayWebVitalsAggregated(): void {
	const yesterday = new Date();
	yesterday.setDate(yesterday.getDate() - 1);
	const dateStr = yesterday.toISOString().split("T")[0];

	try {
		const existing = sqlite
			.prepare("SELECT 1 FROM web_vitals_daily WHERE date = ? LIMIT 1")
			.get(dateStr);
		if (!existing) aggregateWebVitalsDaily(dateStr);
	} catch {
		// Tabel ontbreekt — skip.
	}
}

/**
 * Verwijder ruwe Web Vitals events ouder dan 7 dagen. Daily-aggregaten blijven
 * 90 dagen staan (dezelfde retentie als analytics_daily).
 */
export function purgeOldWebVitals(): void {
	const now = Math.floor(Date.now() / 1000);
	const sevenDaysAgo = now - 7 * 86400;
	const ninetyDaysAgo = now - 90 * 86400;

	try {
		sqlite.prepare("DELETE FROM web_vitals_raw WHERE created_at < ?").run(sevenDaysAgo);
	} catch {
		// Tabel ontbreekt — skip.
	}
	try {
		sqlite.prepare("DELETE FROM web_vitals_daily WHERE created_at < ?").run(ninetyDaysAgo);
	} catch {
		// Tabel ontbreekt — skip.
	}
}

export interface PerformanceSummary {
	pattern: string;
	metric: WebVitalMetric;
	samples: number;
	p50: number | null;
	p75: number | null;
	p95: number | null;
	goodPct: number;
	niPct: number;
	poorPct: number;
}

/**
 * Aggregaten over de afgelopen N dagen, gerolled-up vanuit web_vitals_daily.
 */
export function getPerformanceSummary(days: number): PerformanceSummary[] {
	const cutoffDate = new Date();
	cutoffDate.setDate(cutoffDate.getDate() - days);
	const cutoffStr = cutoffDate.toISOString().split("T")[0];

	let rows: DailyRow[] = [];
	try {
		rows = sqlite
			.prepare(
				`SELECT route_pattern, metric,
				        SUM(samples) AS samples,
				        AVG(p50) AS p50,
				        AVG(p75) AS p75,
				        AVG(p95) AS p95,
				        SUM(good_count) AS good_count,
				        SUM(needs_improvement_count) AS needs_improvement_count,
				        SUM(poor_count) AS poor_count
				 FROM web_vitals_daily
				 WHERE date >= ?
				 GROUP BY route_pattern, metric
				 ORDER BY samples DESC`,
			)
			.all(cutoffStr) as DailyRow[];
	} catch {
		return [];
	}

	return rows
		.filter((r) => isValidMetric(r.metric))
		.map((r) => {
			const total = r.good_count + r.needs_improvement_count + r.poor_count;
			return {
				pattern: r.route_pattern,
				metric: r.metric as WebVitalMetric,
				samples: r.samples,
				p50: r.p50,
				p75: r.p75,
				p95: r.p95,
				goodPct: total > 0 ? (r.good_count / total) * 100 : 0,
				niPct: total > 0 ? (r.needs_improvement_count / total) * 100 : 0,
				poorPct: total > 0 ? (r.poor_count / total) * 100 : 0,
			};
		});
}
