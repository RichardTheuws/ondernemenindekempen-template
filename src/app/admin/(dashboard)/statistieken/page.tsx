import { StatistiekenTabs } from "@/components/statistieken-tabs";
import { ensureYesterdayAggregated } from "@/lib/analytics";
import { sqlite } from "@/lib/db";
import Link from "next/link";

type Range = { start: number; end: number; label: string };
type Row = Record<string, number | string | null>;

const HUMAN_FILTER = `traffic_source IN ('direct','search','social','referral','llm_referral')`;

function getDateRange(range: string): Range {
	const now = Math.floor(Date.now() / 1000);
	switch (range) {
		case "7":
			return { start: now - 7 * 86400, end: now, label: "Laatste 7 dagen" };
		case "30":
			return { start: now - 30 * 86400, end: now, label: "Laatste 30 dagen" };
		case "90":
			return { start: now - 90 * 86400, end: now, label: "Laatste 90 dagen" };
		default:
			return {
				start: Math.floor(new Date(new Date().toISOString().split("T")[0]).getTime() / 1000),
				end: now,
				label: "Vandaag",
			};
	}
}

function fmt(n: number): string {
	return n.toLocaleString("nl-NL");
}

function pct(n: number, total: number): string {
	if (total === 0) return "0%";
	return `${((n / total) * 100).toFixed(1)}%`;
}

function classifyReferrer(ref: string): string {
	const r = ref.toLowerCase();
	if (
		r.includes("google.") ||
		r.includes("bing.") ||
		r.includes("duckduckgo") ||
		r.includes("yahoo") ||
		r.includes("ecosia") ||
		r.includes("yandex") ||
		r.includes("baidu")
	)
		return "search";
	if (
		r.includes("chatgpt") ||
		r.includes("claude.ai") ||
		r.includes("perplexity") ||
		r.includes("gemini") ||
		r.includes("copilot.microsoft") ||
		r.includes("openai") ||
		r.includes("phind") ||
		r.includes("you.com")
	)
		return "llm";
	if (
		r.includes("facebook") ||
		r.includes("linkedin") ||
		r.includes("twitter") ||
		r.includes("x.com") ||
		r.includes("t.co") ||
		r.includes("reddit") ||
		r.includes("instagram") ||
		r.includes("tiktok")
	)
		return "social";
	return "other";
}

export default async function StatistiekenPage({
	searchParams,
}: {
	searchParams: Promise<{ periode?: string }>;
}) {
	const params = await searchParams;
	const periode = params.periode ?? "30";

	try {
		ensureYesterdayAggregated();
	} catch {
		// Tables might not exist
	}

	const { start, end, label } = getDateRange(periode);

	let humanViews = 0;
	let humanSessions = 0;
	let humanBusinessViews = 0;
	let llmCrawlerViews = 0;
	let mailPrefetchViews = 0;
	let otherBotViews = 0;
	let searchCount = 0;

	let topPages: Array<{ path: string; views: number; sessions: number }> = [];
	let topSearches: Array<{ query: string; count: number }> = [];
	let zeroResultSearches: Array<{ query: string; count: number }> = [];
	let zeroResultTotal = 0;
	let devices: Array<{ device_type: string; count: number }> = [];
	let topReferrers: Array<{ referrer: string; views: number; bucket: string }> = [];

	let crawlerByDay: Array<{ d: string; n: number }> = [];
	let llmReferrals: Array<{ referrer: string; views: number }> = [];
	let llmReferralTotal = 0;
	let searchEngines: Array<{ referrer: string; views: number }> = [];
	let searchEngineTotal = 0;

	try {
		const human = sqlite
			.prepare(
				`SELECT
          COUNT(*) AS views,
          COUNT(DISTINCT session_hash) AS sessions,
          SUM(CASE WHEN entity_type='business' THEN 1 ELSE 0 END) AS business_views
        FROM page_views
        WHERE created_at >= ? AND created_at < ? AND ${HUMAN_FILTER}`,
			)
			.get(start, end) as Row | undefined;
		humanViews = Number(human?.views ?? 0);
		humanSessions = Number(human?.sessions ?? 0);
		humanBusinessViews = Number(human?.business_views ?? 0);

		// LLM-crawler count: prefer analytics_daily JSON aggregates for past days
		// (preserves history that was overwritten in the v1.32.0 retro-classify),
		// fall back to live page_views for today.
		const startDateStr = new Date(start * 1000).toISOString().split("T")[0];
		const aggCrawler = sqlite
			.prepare(
				`SELECT COALESCE(SUM(CAST(json_extract(traffic_sources, '$.llm_crawler') AS INTEGER)), 0) AS n
         FROM analytics_daily
         WHERE date >= ? AND date < date('now') AND traffic_sources IS NOT NULL`,
			)
			.get(startDateStr) as Row | undefined;
		const liveCrawlerToday = sqlite
			.prepare(
				`SELECT COUNT(*) AS n FROM page_views
         WHERE created_at >= unixepoch(date('now')) AND traffic_source = 'llm_crawler'`,
			)
			.get() as Row | undefined;
		llmCrawlerViews = Number(aggCrawler?.n ?? 0) + Number(liveCrawlerToday?.n ?? 0);

		const mailPrefetch = sqlite
			.prepare(
				`SELECT COUNT(*) AS n FROM page_views
         WHERE created_at >= ? AND created_at < ?
           AND traffic_source IN ('email_prefetch','email_tracking')`,
			)
			.get(start, end) as Row | undefined;
		mailPrefetchViews = Number(mailPrefetch?.n ?? 0);

		const suspect = sqlite
			.prepare(
				`SELECT COUNT(*) AS n FROM page_views
         WHERE created_at >= ? AND created_at < ? AND traffic_source = 'suspected_llm'`,
			)
			.get(start, end) as Row | undefined;
		otherBotViews = Number(suspect?.n ?? 0);

		const searchStats = sqlite
			.prepare(
				"SELECT COUNT(*) AS count FROM search_queries WHERE created_at >= ? AND created_at < ?",
			)
			.get(start, end) as Row | undefined;
		searchCount = Number(searchStats?.count ?? 0);

		topPages = sqlite
			.prepare(
				`SELECT path, COUNT(*) AS views, COUNT(DISTINCT session_hash) AS sessions
         FROM page_views
         WHERE created_at >= ? AND created_at < ? AND ${HUMAN_FILTER}
         GROUP BY path ORDER BY views DESC LIMIT 10`,
			)
			.all(start, end) as Array<{ path: string; views: number; sessions: number }>;

		topSearches = sqlite
			.prepare(
				`SELECT query, COUNT(*) AS count FROM search_queries
         WHERE created_at >= ? AND created_at < ?
         GROUP BY query ORDER BY count DESC LIMIT 10`,
			)
			.all(start, end) as Array<{ query: string; count: number }>;

		zeroResultSearches = sqlite
			.prepare(
				`SELECT query, COUNT(*) AS count FROM search_queries
         WHERE created_at >= ? AND created_at < ? AND result_count = 0
         GROUP BY query ORDER BY count DESC LIMIT 20`,
			)
			.all(start, end) as Array<{ query: string; count: number }>;

		const zeroTotal = sqlite
			.prepare(
				"SELECT COUNT(*) AS n FROM search_queries WHERE created_at >= ? AND created_at < ? AND result_count = 0",
			)
			.get(start, end) as Row | undefined;
		zeroResultTotal = Number(zeroTotal?.n ?? 0);

		devices = sqlite
			.prepare(
				`SELECT device_type, COUNT(*) AS count FROM page_views
         WHERE created_at >= ? AND created_at < ? AND ${HUMAN_FILTER}
         GROUP BY device_type ORDER BY count DESC`,
			)
			.all(start, end) as Array<{ device_type: string; count: number }>;

		const refRows = sqlite
			.prepare(
				`SELECT referrer, COUNT(*) AS views FROM page_views
         WHERE created_at >= ? AND created_at < ? AND ${HUMAN_FILTER}
           AND referrer IS NOT NULL AND referrer != ''
         GROUP BY referrer ORDER BY views DESC LIMIT 15`,
			)
			.all(start, end) as Array<{ referrer: string; views: number }>;
		topReferrers = refRows.map((r) => ({ ...r, bucket: classifyReferrer(r.referrer) }));

		// Crawler activity per day (last 14 days). Read from analytics_daily JSON
		// for past days (preserves pre-regression history) and from live page_views
		// for today. Days without an aggregate AND not today are gaps — we surface
		// them rather than silently zero-fill.
		const aggCrawlerDays = sqlite
			.prepare(
				`SELECT date AS d,
            COALESCE(CAST(json_extract(traffic_sources, '$.llm_crawler') AS INTEGER), 0) AS n
         FROM analytics_daily
         WHERE date >= date('now','-14 days') AND date < date('now')
           AND traffic_sources IS NOT NULL
         ORDER BY date`,
			)
			.all() as Array<{ d: string; n: number }>;
		const todayCrawlerRow = sqlite
			.prepare(
				`SELECT date('now') AS d, COUNT(*) AS n
         FROM page_views
         WHERE created_at >= unixepoch(date('now'))
           AND traffic_source = 'llm_crawler'`,
			)
			.get() as { d: string; n: number };
		crawlerByDay = aggCrawlerDays.filter((r) => r.n > 0);
		if (todayCrawlerRow && todayCrawlerRow.n > 0) {
			crawlerByDay.push(todayCrawlerRow);
		}

		llmReferrals = sqlite
			.prepare(
				`SELECT referrer, COUNT(*) AS views FROM page_views
         WHERE created_at >= ? AND created_at < ?
           AND traffic_source = 'llm_referral'
         GROUP BY referrer ORDER BY views DESC LIMIT 10`,
			)
			.all(start, end) as Array<{ referrer: string; views: number }>;
		llmReferralTotal = llmReferrals.reduce((s, r) => s + r.views, 0);

		searchEngines = sqlite
			.prepare(
				`SELECT referrer, COUNT(*) AS views FROM page_views
         WHERE created_at >= ? AND created_at < ?
           AND traffic_source = 'search'
         GROUP BY referrer ORDER BY views DESC LIMIT 10`,
			)
			.all(start, end) as Array<{ referrer: string; views: number }>;
		searchEngineTotal = searchEngines.reduce((s, r) => s + r.views, 0);
	} catch {
		// Tables might not exist
	}

	const totalViews = humanViews + llmCrawlerViews + mailPrefetchViews + otherBotViews;
	const totalDevices = devices.reduce((sum, d) => sum + d.count, 0);
	const crawlerMax = Math.max(1, ...crawlerByDay.map((r) => r.n));

	const ranges = [
		{ value: "vandaag", label: "Vandaag" },
		{ value: "7", label: "7 dagen" },
		{ value: "30", label: "30 dagen" },
		{ value: "90", label: "90 dagen" },
	];

	const sourceBucketLabels: Record<string, string> = {
		search: "Zoekmachine",
		llm: "LLM-platform",
		social: "Sociaal",
		other: "Overig",
	};

	return (
		<div className="space-y-8">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Statistieken</h1>
				<span className="text-sm text-gray-500">{label}</span>
			</div>

			<StatistiekenTabs current="eigen" />

			<div className="flex flex-wrap gap-2">
				{ranges.map((r) => (
					<Link
						key={r.value}
						href={
							r.value === "vandaag"
								? "/admin/statistieken"
								: `/admin/statistieken?periode=${r.value}`
						}
						className={`rounded-md px-3 py-1.5 text-sm font-medium ${
							periode === r.value
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						{r.label}
					</Link>
				))}
			</div>

			{/* Verkeer-mix banner */}
			<section className="rounded-lg border border-gray-200 bg-white p-5">
				<h2 className="mb-3 text-sm font-medium text-gray-700">
					Wat zit er in {fmt(totalViews)} totaal-views?
				</h2>
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
					<div className="rounded-md bg-emerald-50 p-3">
						<p className="text-xs font-medium text-emerald-700">Echte mensen</p>
						<p className="mt-1 text-2xl font-bold text-emerald-900">{fmt(humanViews)}</p>
						<p className="text-xs text-emerald-700">{pct(humanViews, totalViews)} van totaal</p>
					</div>
					<div className="rounded-md bg-sky-50 p-3">
						<p className="text-xs font-medium text-sky-700">LLM-crawlers</p>
						<p className="mt-1 text-2xl font-bold text-sky-900">{fmt(llmCrawlerViews)}</p>
						<p className="text-xs text-sky-700">
							{pct(llmCrawlerViews, totalViews)} — ChatGPT, Claude, Perplexity (indexering)
						</p>
					</div>
					<div className="rounded-md bg-amber-50 p-3">
						<p className="text-xs font-medium text-amber-700">Mail-prefetchers</p>
						<p className="mt-1 text-2xl font-bold text-amber-900">{fmt(mailPrefetchViews)}</p>
						<p className="text-xs text-amber-700">
							{pct(mailPrefetchViews, totalViews)} — security-scanners openen magic-links
						</p>
					</div>
					<div className="rounded-md bg-gray-50 p-3">
						<p className="text-xs font-medium text-gray-600">Overige bots</p>
						<p className="mt-1 text-2xl font-bold text-gray-800">{fmt(otherBotViews)}</p>
						<p className="text-xs text-gray-600">
							{pct(otherBotViews, totalViews)} — scrapers en anonieme crawlers
						</p>
					</div>
				</div>
				<p className="mt-3 text-xs text-gray-500">
					De cijfers hieronder tellen alleen <strong>echte mensen</strong> mee. LLM-indexering vind
					je verderop in de eigen sectie.
				</p>
			</section>

			{/* Mens-stats cards */}
			<section>
				<h2 className="mb-3 text-lg font-semibold text-gray-900">
					Bezoekers ({label.toLowerCase()})
				</h2>
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
					<div className="rounded-lg border border-gray-200 bg-white p-4">
						<p className="text-xs text-gray-500">Pagina-views</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(humanViews)}</p>
					</div>
					<div className="rounded-lg border border-gray-200 bg-white p-4">
						<p className="text-xs text-gray-500">Unieke sessies</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(humanSessions)}</p>
					</div>
					<div className="rounded-lg border border-gray-200 bg-white p-4">
						<p className="text-xs text-gray-500">Bedrijfsprofiel-views</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(humanBusinessViews)}</p>
					</div>
					<div className="rounded-lg border border-gray-200 bg-white p-4">
						<p className="text-xs text-gray-500">Zoekopdrachten op site</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(searchCount)}</p>
					</div>
				</div>
			</section>

			<div className="grid gap-6 lg:grid-cols-2">
				<div>
					<h2 className="mb-3 text-lg font-semibold text-gray-900">Top 10 bezochte pagina's</h2>
					<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
						{topPages.length === 0 ? (
							<p className="p-4 text-sm text-gray-500">Geen data beschikbaar</p>
						) : (
							<table className="min-w-full divide-y divide-gray-200">
								<thead className="bg-gray-50">
									<tr>
										<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
											Pagina
										</th>
										<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
											Views
										</th>
										<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
											Sessies
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-gray-200">
									{topPages.map((p) => (
										<tr key={p.path}>
											<td className="max-w-xs truncate px-4 py-2 text-sm text-gray-900">
												{p.path}
											</td>
											<td className="px-4 py-2 text-right text-sm text-gray-500">{fmt(p.views)}</td>
											<td className="px-4 py-2 text-right text-sm text-gray-500">
												{fmt(p.sessions)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</div>
				</div>

				<div>
					<h2 className="mb-3 text-lg font-semibold text-gray-900">Top 10 zoekopdrachten</h2>
					<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
						{topSearches.length === 0 ? (
							<p className="p-4 text-sm text-gray-500">Geen data beschikbaar</p>
						) : (
							<table className="min-w-full divide-y divide-gray-200">
								<thead className="bg-gray-50">
									<tr>
										<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
											Zoekopdracht
										</th>
										<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
											Aantal
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-gray-200">
									{topSearches.map((s) => (
										<tr key={s.query}>
											<td className="px-4 py-2 text-sm text-gray-900">{s.query}</td>
											<td className="px-4 py-2 text-right text-sm text-gray-500">{fmt(s.count)}</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</div>
				</div>

				<div>
					<div className="mb-3 flex items-baseline justify-between">
						<h2 className="text-lg font-semibold text-gray-900">Zoekopdrachten zonder resultaat</h2>
						<span className="text-sm text-gray-500">
							{searchCount > 0 ? pct(zeroResultTotal, searchCount) : "0%"} van {fmt(searchCount)}{" "}
							zoekopdrachten
						</span>
					</div>
					<p className="mb-3 text-xs text-gray-600">
						Inhoudelijke gaten: waar mensen wel naar zoeken maar wij geen profielen of artikelen
						voor hebben. Direct bruikbaar als content-prioriteit-lijst voor SEO.
					</p>
					<div className="overflow-hidden rounded-lg border border-amber-200 bg-amber-50/30">
						{zeroResultSearches.length === 0 ? (
							<p className="p-4 text-sm text-gray-500">
								Geen zoekopdrachten zonder resultaat in deze periode — alle queries leverden
								minstens 1 hit op.
							</p>
						) : (
							<table className="min-w-full divide-y divide-amber-200">
								<thead className="bg-amber-50">
									<tr>
										<th className="px-4 py-3 text-left text-xs font-medium uppercase text-amber-900">
											Zoekopdracht
										</th>
										<th className="px-4 py-3 text-right text-xs font-medium uppercase text-amber-900">
											Aantal hits
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-amber-100">
									{zeroResultSearches.map((s) => (
										<tr key={s.query}>
											<td className="px-4 py-2 text-sm text-gray-900">{s.query}</td>
											<td className="px-4 py-2 text-right text-sm font-medium text-amber-900">
												{fmt(s.count)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</div>
				</div>

				<div>
					<h2 className="mb-3 text-lg font-semibold text-gray-900">Apparaten</h2>
					<div className="rounded-lg border border-gray-200 bg-white p-4">
						{devices.length === 0 ? (
							<p className="text-sm text-gray-500">Geen data beschikbaar</p>
						) : (
							<div className="space-y-3">
								{devices.map((d) => {
									const p = totalDevices > 0 ? Math.round((d.count / totalDevices) * 100) : 0;
									const label =
										d.device_type === "desktop"
											? "Desktop"
											: d.device_type === "mobile"
												? "Mobiel"
												: d.device_type === "tablet"
													? "Tablet"
													: (d.device_type ?? "Onbekend");
									return (
										<div key={d.device_type ?? "unknown"}>
											<div className="flex justify-between text-sm">
												<span className="text-gray-700">{label}</span>
												<span className="text-gray-500">
													{p}% ({fmt(d.count)})
												</span>
											</div>
											<div className="mt-1 h-2 rounded-full bg-gray-100">
												<div className="h-2 rounded-full bg-gray-600" style={{ width: `${p}%` }} />
											</div>
										</div>
									);
								})}
							</div>
						)}
					</div>
				</div>

				<div>
					<h2 className="mb-3 text-lg font-semibold text-gray-900">Top referrers</h2>
					<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
						{topReferrers.length === 0 ? (
							<p className="p-4 text-sm text-gray-500">Geen data beschikbaar</p>
						) : (
							<table className="min-w-full divide-y divide-gray-200">
								<thead className="bg-gray-50">
									<tr>
										<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
											Bron
										</th>
										<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
											Type
										</th>
										<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
											Views
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-gray-200">
									{topReferrers.map((r) => (
										<tr key={r.referrer}>
											<td className="max-w-xs truncate px-4 py-2 text-sm text-gray-900">
												{r.referrer}
											</td>
											<td className="px-4 py-2 text-sm text-gray-500">
												{sourceBucketLabels[r.bucket] ?? "Overig"}
											</td>
											<td className="px-4 py-2 text-right text-sm text-gray-500">{fmt(r.views)}</td>
										</tr>
									))}
								</tbody>
							</table>
						)}
					</div>
				</div>
			</div>

			{/* Indexering & LLM-citaten */}
			<section className="space-y-4 rounded-lg border border-sky-200 bg-sky-50/40 p-5">
				<div>
					<h2 className="text-lg font-semibold text-gray-900">Indexering & LLM-citaten</h2>
					<p className="mt-1 text-sm text-gray-600">
						Hoe vaak we worden gespiderd door zoekmachines en LLMs, en hoe vaak we daadwerkelijk in
						chatbot-antwoorden of zoekresultaten worden geklikt.
					</p>
				</div>

				<div className="grid gap-4 lg:grid-cols-3">
					<div className="rounded-md border border-sky-200 bg-white p-4">
						<p className="text-xs font-medium text-sky-700">LLM-crawler hits</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(llmCrawlerViews)}</p>
						<p className="mt-1 text-xs text-gray-500">in {label.toLowerCase()}</p>
					</div>
					<div className="rounded-md border border-sky-200 bg-white p-4">
						<p className="text-xs font-medium text-sky-700">Klikken vanuit zoekmachines</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(searchEngineTotal)}</p>
						<p className="mt-1 text-xs text-gray-500">Google, Bing, DuckDuckGo, etc.</p>
					</div>
					<div className="rounded-md border border-sky-200 bg-white p-4">
						<p className="text-xs font-medium text-sky-700">Klikken vanuit LLM-platforms</p>
						<p className="mt-1 text-2xl font-bold text-gray-900">{fmt(llmReferralTotal)}</p>
						<p className="mt-1 text-xs text-gray-500">ChatGPT, Claude, Perplexity, Gemini</p>
					</div>
				</div>

				<div>
					<h3 className="mb-2 text-sm font-medium text-gray-700">
						LLM-crawler activiteit laatste 14 dagen
					</h3>
					<div className="overflow-hidden rounded-md border border-sky-200 bg-white">
						{crawlerByDay.length === 0 ? (
							<p className="p-4 text-sm text-gray-500">Geen LLM-crawler activiteit waargenomen</p>
						) : (
							<table className="min-w-full">
								<tbody>
									{crawlerByDay.map((d) => {
										const w = Math.round((d.n / crawlerMax) * 100);
										return (
											<tr key={d.d} className="border-b border-sky-100 last:border-b-0">
												<td className="px-4 py-2 text-xs text-gray-600">{d.d}</td>
												<td className="px-4 py-2">
													<div className="h-2 rounded-full bg-sky-100">
														<div
															className="h-2 rounded-full bg-sky-500"
															style={{ width: `${w}%` }}
														/>
													</div>
												</td>
												<td className="px-4 py-2 text-right text-xs font-medium text-gray-900">
													{fmt(d.n)}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						)}
					</div>
				</div>

				<div className="grid gap-4 lg:grid-cols-2">
					<div>
						<h3 className="mb-2 text-sm font-medium text-gray-700">Zoekmachines</h3>
						<div className="overflow-hidden rounded-md border border-sky-200 bg-white">
							{searchEngines.length === 0 ? (
								<p className="p-4 text-xs text-gray-500">Geen klikken vanuit zoekmachines</p>
							) : (
								<table className="min-w-full">
									<tbody className="divide-y divide-sky-100">
										{searchEngines.map((r) => (
											<tr key={r.referrer}>
												<td className="px-4 py-2 text-sm text-gray-900">{r.referrer}</td>
												<td className="px-4 py-2 text-right text-sm text-gray-500">
													{fmt(r.views)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							)}
						</div>
					</div>
					<div>
						<h3 className="mb-2 text-sm font-medium text-gray-700">LLM-platforms (citaten)</h3>
						<div className="overflow-hidden rounded-md border border-sky-200 bg-white">
							{llmReferrals.length === 0 ? (
								<p className="p-4 text-xs text-gray-500">
									Nog geen klikken vanuit LLM-platforms in deze periode.
								</p>
							) : (
								<table className="min-w-full">
									<tbody className="divide-y divide-sky-100">
										{llmReferrals.map((r) => (
											<tr key={r.referrer}>
												<td className="px-4 py-2 text-sm text-gray-900">{r.referrer}</td>
												<td className="px-4 py-2 text-right text-sm text-gray-500">
													{fmt(r.views)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							)}
						</div>
					</div>
				</div>
			</section>

			<p className="text-xs text-gray-400">
				Privacy: geen cookies, geen third-party trackers. Sessies worden geïdentificeerd via een
				dagelijks-vervangende SHA256-hash van IP + browser-vingerafdruk + datum. Pagina-views worden
				90 dagen bewaard, zoekopdrachten 180 dagen, daarna automatisch verwijderd.
			</p>
		</div>
	);
}
