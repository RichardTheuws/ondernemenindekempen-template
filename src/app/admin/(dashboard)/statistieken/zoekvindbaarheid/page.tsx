import { StatistiekenTabs } from "@/components/statistieken-tabs";
import { type GscOverview, ensureGscFresh, getGscOverview } from "@/lib/gsc-client";
import Link from "next/link";

export const dynamic = "force-dynamic";

const PERIODS = [
	{ value: "7", label: "7 dagen" },
	{ value: "28", label: "28 dagen" },
	{ value: "90", label: "90 dagen" },
];

function fmtInt(n: number): string {
	return Math.round(n).toLocaleString("nl-NL");
}
function fmtPct(n: number): string {
	return `${(n * 100).toFixed(2)}%`;
}
function fmtPos(n: number): string {
	return n > 0 ? n.toFixed(1) : "—";
}
function fmtMoment(ts: number | null): string {
	if (!ts) return "nog niet";
	return new Date(ts * 1000).toLocaleString("nl-NL", { dateStyle: "medium", timeStyle: "short" });
}
function pathOf(url: string): string {
	try {
		return new URL(url).pathname || url;
	} catch {
		return url;
	}
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
	return (
		<div className="rounded-lg border border-gray-200 bg-white p-4">
			<div className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</div>
			<div className="mt-1 text-2xl font-bold text-gray-900">{value}</div>
			{sub ? <div className="mt-0.5 text-xs text-gray-500">{sub}</div> : null}
		</div>
	);
}

function MetricTable({
	title,
	caption,
	rows,
}: { title: string; caption: string; rows: GscOverview["topQueries"] }) {
	return (
		<div className="rounded-lg border border-gray-200 bg-white">
			<div className="border-b border-gray-100 px-4 py-3">
				<h3 className="font-medium text-gray-900">{title}</h3>
				<p className="text-xs text-gray-500">{caption}</p>
			</div>
			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="text-left text-xs uppercase tracking-wide text-gray-500">
							<th className="px-4 py-2 font-medium">Term / pagina</th>
							<th className="px-4 py-2 text-right font-medium">Klikken</th>
							<th className="px-4 py-2 text-right font-medium">Vertoningen</th>
							<th className="px-4 py-2 text-right font-medium">CTR</th>
							<th className="px-4 py-2 text-right font-medium">Positie</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((r) => (
							<tr key={r.key} className="border-t border-gray-50">
								<td className="max-w-[280px] truncate px-4 py-2 text-gray-900" title={r.key}>
									{pathOf(r.key)}
								</td>
								<td className="px-4 py-2 text-right tabular-nums text-gray-900">
									{fmtInt(r.clicks)}
								</td>
								<td className="px-4 py-2 text-right tabular-nums text-gray-600">
									{fmtInt(r.impressions)}
								</td>
								<td className="px-4 py-2 text-right tabular-nums text-gray-600">{fmtPct(r.ctr)}</td>
								<td className="px-4 py-2 text-right tabular-nums text-gray-600">
									{fmtPos(r.position)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}

export default async function ZoekvindbaarheidPage({
	searchParams,
}: {
	searchParams: Promise<{ periode?: string }>;
}): Promise<React.ReactElement> {
	const params = await searchParams;
	const periode = params.periode === "7" ? "7" : params.periode === "90" ? "90" : "28";
	const days = Number(periode);

	// Lazy refresh: ingest if the last run is older than 6h. Never throws.
	await ensureGscFresh();
	const data = getGscOverview(days);

	return (
		<div className="space-y-6">
			<div>
				<h1 className="text-2xl font-bold text-gray-900">Zoekvindbaarheid</h1>
				<p className="mt-1 text-sm text-gray-600">
					Google Search Console — klikken, vertoningen, CTR en positie per zoekterm en pagina.
					Dagelijks opgehaald, 6 uur gecachet. Bing komt later op hetzelfde tabblad.
				</p>
			</div>

			<StatistiekenTabs current="zoekvindbaarheid" />

			{!data.configured ? (
				<div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
					<strong>Nog niet gekoppeld.</strong> Plaats de service-account-sleutel op de server en
					voeg het service-account-adres toe als gebruiker in Search Console. Stappen staan in{" "}
					<code className="rounded bg-amber-100 px-1">docs/seo/gsc-service-account-setup.md</code>.
				</div>
			) : !data.hasData ? (
				<div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
					<strong>Gekoppeld, wacht op data.</strong> De sleutel werkt; er is nog geen data binnen.
					Mogelijke oorzaken: de property is net toegevoegd (Search Console heeft ~2 dagen
					vertraging), of de toegang is nog niet doorgekomen.
					{data.lastStatus === "error" && data.lastMessage ? (
						<div className="mt-2 rounded bg-blue-100 px-2 py-1 font-mono text-xs">
							API-melding: {data.lastMessage}
						</div>
					) : null}
				</div>
			) : null}

			<div className="flex flex-wrap items-center gap-2">
				<span className="text-sm text-gray-500">Periode:</span>
				{PERIODS.map((p) => (
					<Link
						key={p.value}
						href={`/admin/statistieken/zoekvindbaarheid?periode=${p.value}`}
						className={`rounded-md px-3 py-1.5 text-sm transition ${
							p.value === periode
								? "bg-gray-900 text-white"
								: "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
						}`}
					>
						{p.label}
					</Link>
				))}
				<span className="ml-auto text-xs text-gray-400">{data.rangeLabel}</span>
			</div>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<KpiCard label="Klikken" value={fmtInt(data.totals.clicks)} />
				<KpiCard label="Vertoningen" value={fmtInt(data.totals.impressions)} />
				<KpiCard label="Gem. CTR" value={fmtPct(data.totals.ctr)} />
				<KpiCard label="Gem. positie" value={fmtPos(data.totals.position)} />
			</div>

			{data.hasData ? (
				<div className="grid gap-4 lg:grid-cols-2">
					<MetricTable
						title="Top zoektermen"
						caption="Op klikken, geaggregeerd over de periode"
						rows={data.topQueries}
					/>
					<MetricTable
						title="Top pagina's"
						caption="Op klikken, geaggregeerd over de periode"
						rows={data.topPages}
					/>
				</div>
			) : null}

			{data.weekly.length > 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h3 className="font-medium text-gray-900">Wekelijkse trend</h3>
					<div className="mt-3 space-y-1.5">
						{data.weekly.map((w) => {
							const max = Math.max(...data.weekly.map((x) => x.clicks), 1);
							return (
								<div key={w.week} className="flex items-center gap-3 text-sm">
									<span className="w-20 shrink-0 text-xs text-gray-500">{w.week}</span>
									<div className="h-4 flex-1 rounded bg-gray-100">
										<div
											className="h-4 rounded bg-[#0C7ABF]"
											style={{ width: `${Math.round((w.clicks / max) * 100)}%` }}
										/>
									</div>
									<span className="w-24 shrink-0 text-right tabular-nums text-gray-600">
										{fmtInt(w.clicks)} klikken
									</span>
								</div>
							);
						})}
					</div>
				</div>
			) : null}

			<p className="text-xs text-gray-400">
				Laatst bijgewerkt: {fmtMoment(data.lastRunAt)}
				{data.lastStatus ? ` · status: ${data.lastStatus}` : ""}. Bron: Google Search Console API
				(service-account, read-only).
			</p>
		</div>
	);
}
