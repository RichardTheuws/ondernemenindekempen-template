import { StatistiekenTabs } from "@/components/statistieken-tabs";
import { fetchCloudflareAnalytics } from "@/lib/cloudflare-analytics";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function fmt(n: number): string {
	return n.toLocaleString("nl-NL");
}

function fmtBytes(bytes: number): string {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
	if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
	return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function pct(n: number, total: number): string {
	if (total === 0) return "0%";
	return `${((n / total) * 100).toFixed(1)}%`;
}

function fmtDay(dateStr: string): string {
	const d = new Date(`${dateStr}T00:00:00Z`);
	return d.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });
}

function countryName(code: string): string {
	const names: Record<string, string> = {
		NL: "Nederland",
		BE: "België",
		DE: "Duitsland",
		FR: "Frankrijk",
		GB: "VK",
		US: "VS",
		SG: "Singapore",
		IE: "Ierland",
		LU: "Luxemburg",
		ES: "Spanje",
		IT: "Italië",
		CN: "China",
		RU: "Rusland",
		IN: "India",
		BR: "Brazilië",
		CA: "Canada",
		AU: "Australië",
		JP: "Japan",
		KR: "Zuid-Korea",
		FI: "Finland",
		SE: "Zweden",
		NO: "Noorwegen",
		DK: "Denemarken",
		AT: "Oostenrijk",
		CH: "Zwitserland",
		PL: "Polen",
		PT: "Portugal",
		CZ: "Tsjechië",
		RO: "Roemenië",
		TR: "Turkije",
		UA: "Oekraïne",
		MX: "Mexico",
		ZA: "Zuid-Afrika",
	};
	if (code === "T1") return "Tor-exit-node";
	if (code === "XX") return "Onbekend";
	return names[code] ?? code;
}

const PERIODS = [
	{ value: "7", days: 7, label: "7 dagen" },
	{ value: "14", days: 14, label: "14 dagen" },
	{ value: "30", days: 30, label: "30 dagen" },
];

export default async function EdgeStatistiekenPage({
	searchParams,
}: {
	searchParams: Promise<{ periode?: string }>;
}) {
	const params = await searchParams;
	const periodValue = params.periode ?? "7";
	const period = PERIODS.find((p) => p.value === periodValue) ?? PERIODS[0];

	let data: Awaited<ReturnType<typeof fetchCloudflareAnalytics>> | null = null;
	let error: string | null = null;
	try {
		data = await fetchCloudflareAnalytics(period.days, 23);
	} catch (e) {
		error = e instanceof Error ? e.message : String(e);
	}

	if (!data && !error) {
		return (
			<div className="space-y-8">
				<div className="flex items-center justify-between">
					<h1 className="text-2xl font-bold text-gray-900">Cloudflare edge</h1>
				</div>
				<StatistiekenTabs current="edge" />
				<div className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
					<p className="font-medium">Cloudflare-credentials niet geconfigureerd.</p>
					<p className="mt-2">
						Stel <code className="rounded bg-amber-100 px-1.5 py-0.5">CLOUDFLARE_API_TOKEN</code> en{" "}
						<code className="rounded bg-amber-100 px-1.5 py-0.5">CLOUDFLARE_ZONE_ID</code> in de{" "}
						<code className="rounded bg-amber-100 px-1.5 py-0.5">.env</code> in. Token-scopes:{" "}
						<em>Zone → Analytics: Read</em> en <em>Account → Account Analytics: Read</em>.
					</p>
				</div>
			</div>
		);
	}

	if (error || !data) {
		return (
			<div className="space-y-8">
				<div className="flex items-center justify-between">
					<h1 className="text-2xl font-bold text-gray-900">Cloudflare edge</h1>
				</div>
				<StatistiekenTabs current="edge" />
				<div className="rounded-lg border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
					<p className="font-medium">Fout bij ophalen Cloudflare-data</p>
					<p className="mt-2 font-mono text-xs">{error}</p>
				</div>
			</div>
		);
	}

	const totalRequests = data.daily.reduce((s, d) => s + d.requests, 0);
	const totalPageViews = data.daily.reduce((s, d) => s + d.pageViews, 0);
	const totalUniques = data.daily.reduce((s, d) => s + d.uniques, 0);
	const totalBytes = data.daily.reduce((s, d) => s + d.bytes, 0);
	const totalThreats = data.daily.reduce((s, d) => s + d.threats, 0);
	const maxRequests = Math.max(1, ...data.daily.map((d) => d.requests));

	const countriesTotal = data.countries.reduce((s, c) => s + c.requests, 0);
	const statusesTotal = data.statuses.reduce((s, c) => s + c.requests, 0);
	const humanPathsTotal = data.humanPaths.reduce((s, c) => s + c.requests, 0);
	const prefetchPathsTotal = data.prefetchPaths.reduce((s, c) => s + c.requests, 0);

	const status2xx = data.statuses
		.filter((s) => s.status >= 200 && s.status < 300)
		.reduce((s, c) => s + c.requests, 0);
	const status3xx = data.statuses
		.filter((s) => s.status >= 300 && s.status < 400)
		.reduce((s, c) => s + c.requests, 0);
	const status4xx = data.statuses
		.filter((s) => s.status >= 400 && s.status < 500)
		.reduce((s, c) => s + c.requests, 0);
	const status5xx = data.statuses
		.filter((s) => s.status >= 500)
		.reduce((s, c) => s + c.requests, 0);

	return (
		<div className="space-y-8">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Cloudflare edge</h1>
				<span className="text-sm text-gray-500">{period.label}</span>
			</div>

			<StatistiekenTabs current="edge" />

			<div className="flex flex-wrap gap-2">
				{PERIODS.map((p) => (
					<Link
						key={p.value}
						href={`/admin/statistieken/edge?periode=${p.value}`}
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
					<strong>Wat zie je hier?</strong> Geaggregeerde edge-statistieken van Cloudflare — alle
					HTTP-requests die de Cloudflare-tunnel bereiken vóór ze de Next.js-app raken. Geen
					cookies, geen client-side scripts; volledig op infrastructuur-niveau. Breakdowns (landen,
					statuscodes, paden) tonen alleen de laatste 24 uur (Free-plan limiet).
				</p>
			</div>

			{/* Hoofdcijfers */}
			<section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
				<Card label="Requests" value={fmt(totalRequests)} sub={`${period.label}`} accent="sky" />
				<Card
					label="Page-views"
					value={fmt(totalPageViews)}
					sub="HTML-responses"
					accent="emerald"
				/>
				<Card
					label="Unieke IP's"
					value={fmt(totalUniques)}
					sub="(per dag opgeteld)"
					accent="indigo"
				/>
				<Card label="Bandbreedte" value={fmtBytes(totalBytes)} sub="Edge-served" accent="violet" />
				<Card
					label="Cache hit ratio"
					value={`${(data.cacheHitRatio * 100).toFixed(1)}%`}
					sub={`${fmt(totalThreats)} threats`}
					accent={data.cacheHitRatio >= 0.5 ? "emerald" : "amber"}
				/>
			</section>

			{/* Dagelijkse trend */}
			<section className="rounded-lg border border-gray-200 bg-white p-5">
				<h2 className="text-sm font-medium text-gray-700">Requests per dag</h2>
				<div className="mt-4 space-y-1.5">
					{data.daily.map((d) => (
						<div
							key={d.date}
							className="grid grid-cols-[100px_1fr_auto] items-center gap-3 text-xs"
						>
							<span className="text-gray-500">{fmtDay(d.date)}</span>
							<div className="relative h-6 overflow-hidden rounded bg-gray-100">
								<div
									className="absolute inset-y-0 left-0 bg-sky-500"
									style={{ width: `${(d.requests / maxRequests) * 100}%` }}
								/>
								<span className="relative z-10 ml-2 inline-flex h-full items-center font-medium text-gray-900">
									{fmt(d.requests)} requests
								</span>
							</div>
							<span className="tabular-nums text-gray-500">
								{fmt(d.uniques)} uniek · {fmtBytes(d.bytes)}
							</span>
						</div>
					))}
				</div>
			</section>

			{/* Statuscode-distributie */}
			<section className="rounded-lg border border-gray-200 bg-white p-5">
				<h2 className="text-sm font-medium text-gray-700">Statuscodes (laatste 24u)</h2>
				<div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
					<StatusBlock label="2xx — OK" count={status2xx} total={statusesTotal} color="emerald" />
					<StatusBlock label="3xx — Redirect" count={status3xx} total={statusesTotal} color="sky" />
					<StatusBlock
						label="4xx — Client error"
						count={status4xx}
						total={statusesTotal}
						color="amber"
					/>
					<StatusBlock
						label="5xx — Server error"
						count={status5xx}
						total={statusesTotal}
						color="rose"
					/>
				</div>
				<details className="mt-4 text-xs text-gray-600">
					<summary className="cursor-pointer hover:text-gray-900">Details per statuscode</summary>
					<table className="mt-3 w-full">
						<tbody>
							{data.statuses.map((s) => (
								<tr key={s.status} className="border-t border-gray-100">
									<td className="py-1.5 font-mono text-gray-700">{s.status}</td>
									<td className="py-1.5 text-right tabular-nums">{fmt(s.requests)}</td>
									<td className="py-1.5 pl-4 text-right text-gray-500">
										{pct(s.requests, statusesTotal)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</details>
			</section>

			<div className="grid gap-6 lg:grid-cols-2">
				{/* Top countries */}
				<section className="rounded-lg border border-gray-200 bg-white p-5">
					<h2 className="text-sm font-medium text-gray-700">
						Top-landen <span className="text-xs text-gray-500">(laatste 24u)</span>
					</h2>
					<div className="mt-4 space-y-1.5">
						{data.countries.slice(0, 12).map((c) => (
							<div
								key={c.country}
								className="grid grid-cols-[1fr_auto_auto] items-center gap-3 text-xs"
							>
								<span className="text-gray-700">{countryName(c.country)}</span>
								<span className="tabular-nums text-gray-500">{fmtBytes(c.bytes)}</span>
								<span className="w-20 text-right font-medium tabular-nums text-gray-900">
									{fmt(c.requests)} · {pct(c.requests, countriesTotal)}
								</span>
							</div>
						))}
					</div>
				</section>

				{/* Top paths — echte bezoekers */}
				<section className="rounded-lg border border-gray-200 bg-white p-5">
					<h2 className="text-sm font-medium text-gray-700">
						Top-paden <span className="text-xs text-gray-500">(200-only, 24u, mensen)</span>
					</h2>
					<div className="mt-4 space-y-1.5">
						{data.humanPaths.slice(0, 15).map((p) => (
							<div key={p.path} className="grid grid-cols-[1fr_auto] items-center gap-3 text-xs">
								<span className="truncate font-mono text-gray-700" title={p.path}>
									{p.path}
								</span>
								<span className="w-20 text-right font-medium tabular-nums text-gray-900">
									{fmt(p.requests)} · {pct(p.requests, humanPathsTotal)}
								</span>
							</div>
						))}
						{data.humanPaths.length === 0 && (
							<p className="text-xs italic text-gray-500">
								Geen menselijk verkeer in deze 24u-window.
							</p>
						)}
					</div>
				</section>
			</div>

			{/* Email-prefetch activiteit — security-scanners op magic-links */}
			{data.prefetchPaths.length > 0 && (
				<section className="rounded-lg border border-amber-200 bg-amber-50/40 p-5">
					<div className="flex items-baseline justify-between">
						<h2 className="text-sm font-medium text-amber-900">
							Email-prefetch activiteit <span className="text-xs text-amber-700">(24u)</span>
						</h2>
						<span className="text-xs tabular-nums text-amber-700">
							{fmt(prefetchPathsTotal)} requests totaal
						</span>
					</div>
					<p className="mt-1 text-xs text-amber-800">
						Magic-link en claim-paden worden automatisch geopend door SES/Gmail/Outlook
						security-scanners zodra een outreach-mail wordt afgeleverd. Dit is geen echt
						bezoekersverkeer — apart getoond zodat het de top-paden hierboven niet vertroebelt.
					</p>
					<div className="mt-3 space-y-1.5">
						{data.prefetchPaths.slice(0, 8).map((p) => (
							<div key={p.path} className="grid grid-cols-[1fr_auto] items-center gap-3 text-xs">
								<span className="truncate font-mono text-amber-900" title={p.path}>
									{p.path}
								</span>
								<span className="w-20 text-right font-medium tabular-nums text-amber-900">
									{fmt(p.requests)} · {pct(p.requests, prefetchPathsTotal)}
								</span>
							</div>
						))}
					</div>
				</section>
			)}
		</div>
	);
}

function Card({
	label,
	value,
	sub,
	accent,
}: {
	label: string;
	value: string;
	sub: string;
	accent: "sky" | "emerald" | "indigo" | "violet" | "amber";
}): React.ReactElement {
	const bg: Record<typeof accent, string> = {
		sky: "bg-sky-50 text-sky-700",
		emerald: "bg-emerald-50 text-emerald-700",
		indigo: "bg-indigo-50 text-indigo-700",
		violet: "bg-violet-50 text-violet-700",
		amber: "bg-amber-50 text-amber-700",
	};
	const valueColor: Record<typeof accent, string> = {
		sky: "text-sky-900",
		emerald: "text-emerald-900",
		indigo: "text-indigo-900",
		violet: "text-violet-900",
		amber: "text-amber-900",
	};
	return (
		<div className={`rounded-md p-3 ${bg[accent]}`}>
			<p className="text-xs font-medium">{label}</p>
			<p className={`mt-1 text-2xl font-bold ${valueColor[accent]}`}>{value}</p>
			<p className="text-xs opacity-75">{sub}</p>
		</div>
	);
}

function StatusBlock({
	label,
	count,
	total,
	color,
}: {
	label: string;
	count: number;
	total: number;
	color: "emerald" | "sky" | "amber" | "rose";
}): React.ReactElement {
	const bg: Record<typeof color, string> = {
		emerald: "bg-emerald-50 border-emerald-200 text-emerald-900",
		sky: "bg-sky-50 border-sky-200 text-sky-900",
		amber: "bg-amber-50 border-amber-200 text-amber-900",
		rose: "bg-rose-50 border-rose-200 text-rose-900",
	};
	return (
		<div className={`rounded-md border p-3 ${bg[color]}`}>
			<p className="text-xs font-medium opacity-80">{label}</p>
			<p className="mt-1 text-xl font-bold">{count.toLocaleString("nl-NL")}</p>
			<p className="text-xs opacity-70">{pct(count, total)} van requests</p>
		</div>
	);
}
