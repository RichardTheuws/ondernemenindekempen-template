import { StatistiekenTabs } from "@/components/statistieken-tabs";
import {
	WEB_VITAL_METRICS,
	type WebVitalMetric,
	ensureYesterdayWebVitalsAggregated,
	getPerformanceSummary,
} from "@/lib/web-vitals";
import Link from "next/link";

export const dynamic = "force-dynamic";

const PATTERN_LABELS: Record<string, string> = {
	home: "Homepage",
	business_detail: "Bedrijfsdetail",
	directory: "Bedrijvengids",
	category: "Categoriepagina",
	region: "Regio-pagina",
	article: "Artikel",
	forum: "Forum",
	marketplace: "Marktplaats",
	claim_flow: "Claim-flow",
	login: "Inloggen",
	register: "Registreren",
	profile: "Profielpagina",
	admin: "Admin",
	page_over: "Over (pagina)",
	page_contact: "Contact (pagina)",
	page_privacy: "Privacy (pagina)",
	page_ontwikkeling: "Ontwikkeling (pagina)",
	other: "Overig",
};

// Google's officiële Core Web Vitals drempels.
const THRESHOLDS: Record<WebVitalMetric, { good: number; poor: number; unit: string }> = {
	LCP: { good: 2500, poor: 4000, unit: "ms" },
	INP: { good: 200, poor: 500, unit: "ms" },
	CLS: { good: 0.1, poor: 0.25, unit: "" },
	TTFB: { good: 800, poor: 1800, unit: "ms" },
};

const METRIC_DESCRIPTIONS: Record<WebVitalMetric, string> = {
	LCP: "Largest Contentful Paint — hoe snel het belangrijkste element zichtbaar is",
	INP: "Interaction to Next Paint — hoe snel de site reageert op klikken/tikken",
	CLS: "Cumulative Layout Shift — hoeveel de pagina onverwacht 'springt' tijdens laden",
	TTFB: "Time to First Byte — hoe snel de server het eerste antwoord stuurt",
};

const PERIODS = [
	{ value: "7", days: 7, label: "7 dagen" },
	{ value: "14", days: 14, label: "14 dagen" },
	{ value: "30", days: 30, label: "30 dagen" },
];

function fmtMs(value: number | null): string {
	if (value === null) return "—";
	if (value < 100) return `${value.toFixed(1)} ms`;
	return `${Math.round(value).toLocaleString("nl-NL")} ms`;
}

function fmtCls(value: number | null): string {
	if (value === null) return "—";
	return value.toFixed(3);
}

function fmtMetric(metric: WebVitalMetric, value: number | null): string {
	return metric === "CLS" ? fmtCls(value) : fmtMs(value);
}

function ratingForValue(
	metric: WebVitalMetric,
	value: number | null,
): "good" | "ni" | "poor" | "unknown" {
	if (value === null) return "unknown";
	const t = THRESHOLDS[metric];
	if (value <= t.good) return "good";
	if (value <= t.poor) return "ni";
	return "poor";
}

const RATING_COLOR: Record<"good" | "ni" | "poor" | "unknown", string> = {
	good: "bg-emerald-100 text-emerald-800",
	ni: "bg-amber-100 text-amber-800",
	poor: "bg-rose-100 text-rose-800",
	unknown: "bg-gray-100 text-gray-500",
};

export default async function PerformancePage({
	searchParams,
}: {
	searchParams: Promise<{ periode?: string }>;
}) {
	const params = await searchParams;
	const periodValue = params.periode ?? "7";
	const period = PERIODS.find((p) => p.value === periodValue) ?? PERIODS[0];

	try {
		ensureYesterdayWebVitalsAggregated();
	} catch {
		// Tabel ontbreekt nog
	}

	const summary = getPerformanceSummary(period.days);

	// Groepeer per route_pattern
	const byPattern = new Map<string, Map<WebVitalMetric, (typeof summary)[number]>>();
	for (const row of summary) {
		let m = byPattern.get(row.pattern);
		if (!m) {
			m = new Map();
			byPattern.set(row.pattern, m);
		}
		m.set(row.metric, row);
	}

	const patterns = Array.from(byPattern.entries()).sort((a, b) => {
		const aTotal = Array.from(a[1].values()).reduce((s, r) => s + r.samples, 0);
		const bTotal = Array.from(b[1].values()).reduce((s, r) => s + r.samples, 0);
		return bTotal - aTotal;
	});

	const totalSamples = summary.reduce((s, r) => s + r.samples, 0);

	// Overall p75 per metric (over alle routes heen, weighted)
	const overallByMetric = new Map<WebVitalMetric, { p75Avg: number; samples: number }>();
	for (const metric of WEB_VITAL_METRICS) {
		const rows = summary.filter((r) => r.metric === metric && r.p75 !== null);
		const totalS = rows.reduce((s, r) => s + r.samples, 0);
		if (totalS === 0) {
			overallByMetric.set(metric, { p75Avg: 0, samples: 0 });
			continue;
		}
		const weighted = rows.reduce((s, r) => s + (r.p75 ?? 0) * r.samples, 0);
		overallByMetric.set(metric, { p75Avg: weighted / totalS, samples: totalS });
	}

	return (
		<div className="space-y-8">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Performance</h1>
				<span className="text-sm text-gray-500">{period.label}</span>
			</div>

			<StatistiekenTabs current="performance" />

			<div className="flex flex-wrap gap-2">
				{PERIODS.map((p) => (
					<Link
						key={p.value}
						href={`/admin/statistieken/performance?periode=${p.value}`}
						className={`rounded-md px-3 py-1.5 text-sm font-medium ${
							periodValue === p.value
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						{p.label}
					</Link>
				))}
			</div>

			<div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-xs text-sky-900">
				<p>
					<strong>Wat zie je hier?</strong> Real-user metingen van Core Web Vitals — de ervaring die
					echte bezoekers hebben met de site, gemeten in hun browser. Geen lab-cijfers (Lighthouse),
					maar de werkelijke laadtijd, responsiviteit en stabiliteit. Aggregaten per route-pattern
					(`/bedrijven/[slug]` telt als één type pagina, niet 32.000 losse rijen). Ruwe metingen
					worden 7 dagen bewaard, daily- aggregaten 90 dagen.
				</p>
			</div>

			{totalSamples === 0 ? (
				<div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
					<p className="font-medium">Nog geen Web Vitals data verzameld.</p>
					<p className="mt-2">
						De client-side beacon (geactiveerd in deze release) verzamelt vanaf nu LCP, INP, CLS en
						TTFB. Eerste data wordt zichtbaar zodra bezoekers de site bezoeken en de
						nightly-aggregatie minstens één keer heeft gedraaid (gisteren's data is morgen
						beschikbaar).
					</p>
				</div>
			) : (
				<>
					{/* Overall samenvatting per metric */}
					<section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						{WEB_VITAL_METRICS.map((metric) => {
							const overall = overallByMetric.get(metric);
							const p75 = overall && overall.samples > 0 ? overall.p75Avg : null;
							const rating = ratingForValue(metric, p75);
							return (
								<div key={metric} className="rounded-md border border-gray-200 bg-white p-4">
									<div className="flex items-baseline justify-between">
										<p className="font-medium text-gray-900">{metric}</p>
										<span
											className={`rounded px-2 py-0.5 text-xs font-medium ${RATING_COLOR[rating]}`}
										>
											{rating === "good"
												? "goed"
												: rating === "ni"
													? "kan beter"
													: rating === "poor"
														? "slecht"
														: "—"}
										</span>
									</div>
									<p className="mt-1 text-2xl font-bold text-gray-900">{fmtMetric(metric, p75)}</p>
									<p className="text-xs text-gray-500">
										p75 over {overall?.samples.toLocaleString("nl-NL") ?? 0} samples
									</p>
									<p className="mt-2 text-xs text-gray-600">{METRIC_DESCRIPTIONS[metric]}</p>
								</div>
							);
						})}
					</section>

					{/* Per-route breakdown */}
					<section className="rounded-lg border border-gray-200 bg-white p-5">
						<h2 className="text-sm font-medium text-gray-700">
							p75 per route-type{" "}
							<span className="text-xs text-gray-500">
								(grootste eerst, {totalSamples.toLocaleString("nl-NL")} samples totaal)
							</span>
						</h2>
						<div className="mt-4 overflow-x-auto">
							<table className="w-full text-sm">
								<thead className="border-b border-gray-200">
									<tr className="text-left text-xs uppercase tracking-wide text-gray-500">
										<th className="pb-2">Route</th>
										<th className="pb-2 text-right">Samples</th>
										{WEB_VITAL_METRICS.map((m) => (
											<th key={m} className="pb-2 pr-2 text-right">
												{m}
											</th>
										))}
									</tr>
								</thead>
								<tbody className="divide-y divide-gray-100">
									{patterns.map(([pattern, metrics]) => {
										const total = Array.from(metrics.values()).reduce((s, r) => s + r.samples, 0);
										return (
											<tr key={pattern}>
												<td className="py-2 font-medium text-gray-900">
													{PATTERN_LABELS[pattern] ?? pattern}
												</td>
												<td className="py-2 text-right tabular-nums text-gray-500">
													{total.toLocaleString("nl-NL")}
												</td>
												{WEB_VITAL_METRICS.map((metric) => {
													const row = metrics.get(metric);
													const rating = ratingForValue(metric, row?.p75 ?? null);
													return (
														<td key={metric} className="py-2 pr-2 text-right tabular-nums">
															<span
																className={`inline-block rounded px-1.5 py-0.5 text-xs ${RATING_COLOR[rating]}`}
															>
																{fmtMetric(metric, row?.p75 ?? null)}
															</span>
														</td>
													);
												})}
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</section>

					{/* Ratings-distributie per metric */}
					<section className="rounded-lg border border-gray-200 bg-white p-5">
						<h2 className="text-sm font-medium text-gray-700">
							Verdeling goed / kan beter / slecht
						</h2>
						<div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
							{WEB_VITAL_METRICS.map((metric) => {
								const rows = summary.filter((r) => r.metric === metric);
								const total = rows.reduce((s, r) => s + r.samples, 0);
								if (total === 0) {
									return (
										<div key={metric} className="rounded-md bg-gray-50 p-3">
											<p className="text-xs font-medium text-gray-700">{metric}</p>
											<p className="mt-1 text-xs italic text-gray-500">geen data</p>
										</div>
									);
								}
								const good = rows.reduce((s, r) => s + (r.goodPct * r.samples) / 100, 0);
								const ni = rows.reduce((s, r) => s + (r.niPct * r.samples) / 100, 0);
								const poor = rows.reduce((s, r) => s + (r.poorPct * r.samples) / 100, 0);
								return (
									<div key={metric} className="rounded-md bg-gray-50 p-3">
										<p className="text-xs font-medium text-gray-700">{metric}</p>
										<div className="mt-2 flex h-3 overflow-hidden rounded">
											<div
												className="bg-emerald-500"
												style={{ width: `${(good / total) * 100}%` }}
												title={`goed: ${((good / total) * 100).toFixed(1)}%`}
											/>
											<div
												className="bg-amber-400"
												style={{ width: `${(ni / total) * 100}%` }}
												title={`kan beter: ${((ni / total) * 100).toFixed(1)}%`}
											/>
											<div
												className="bg-rose-500"
												style={{ width: `${(poor / total) * 100}%` }}
												title={`slecht: ${((poor / total) * 100).toFixed(1)}%`}
											/>
										</div>
										<p className="mt-2 text-xs text-gray-600">
											<span className="text-emerald-700">
												{((good / total) * 100).toFixed(0)}% goed
											</span>{" "}
											·{" "}
											<span className="text-amber-700">
												{((ni / total) * 100).toFixed(0)}% kan beter
											</span>{" "}
											·{" "}
											<span className="text-rose-700">
												{((poor / total) * 100).toFixed(0)}% slecht
											</span>
										</p>
									</div>
								);
							})}
						</div>
					</section>
				</>
			)}
		</div>
	);
}
