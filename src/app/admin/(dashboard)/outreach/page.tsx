import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Outreach — Admin",
};

interface StatusCount {
	status: string;
	c: number;
}

interface KindCount {
	kind: string;
	c: number;
}

export default function OutreachHubPage() {
	const draftCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_drafts GROUP BY status")
		.all() as StatusCount[];
	const backlinkCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_backlinks GROUP BY status")
		.all() as StatusCount[];
	const backlinkKindCounts = sqlite
		.prepare("SELECT kind, COUNT(*) as c FROM outreach_backlinks GROUP BY kind")
		.all() as KindCount[];
	const citationCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_citations GROUP BY status")
		.all() as StatusCount[];
	const gastpostCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_gastposts GROUP BY status")
		.all() as StatusCount[];

	const totalDrafts = draftCounts.reduce((s, c) => s + c.c, 0);
	const sentDrafts = draftCounts
		.filter((c) => ["sent", "responded", "published"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);
	const totalBacklinks = backlinkCounts.reduce((s, c) => s + c.c, 0);
	const liveBacklinks = backlinkCounts.find((c) => c.status === "live")?.c ?? 0;
	const totalCitations = citationCounts.reduce((s, c) => s + c.c, 0);
	const liveCitations = citationCounts.find((c) => c.status === "live")?.c ?? 0;
	const totalGastposts = gastpostCounts.reduce((s, c) => s + c.c, 0);
	const publishedGastposts = gastpostCounts.find((c) => c.status === "published")?.c ?? 0;
	const liveGastpostsInFlight = gastpostCounts
		.filter((c) => ["pitched", "accepted", "revisions"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Outreach</h1>
				<div className="flex items-center gap-3">
					<Link
						href="/admin/outreach/backlinks/nieuw"
						className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Nieuwe backlink
					</Link>
					<Link
						href="/admin/outreach/citations/nieuw"
						className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
					>
						Nieuwe citation
					</Link>
				</div>
			</div>

			<p className="text-sm text-gray-500">
				Centraal overzicht van alle outreach-acties: verenigingen-mails, citation-submissions,
				gastposts en de daaruit voortvloeiende backlinks. Pers & media draait door een eigen module
				(zie menu).
			</p>

			{/* Stats — pers-stijl 4-card grid */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalDrafts}</p>
					<p className="text-xs text-gray-500">Verenigingen-drafts</p>
					{sentDrafts > 0 && (
						<p className="mt-0.5 text-[10px] text-gray-400">{sentDrafts} verzonden</p>
					)}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalCitations}</p>
					<p className="text-xs text-gray-500">Citation-submissions</p>
					{liveCitations > 0 && (
						<p className="mt-0.5 text-[10px] text-gray-400">{liveCitations} live</p>
					)}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalGastposts}</p>
					<p className="text-xs text-gray-500">Gastpost-pitches</p>
					{publishedGastposts > 0 ? (
						<p className="mt-0.5 text-[10px] text-gray-400">{publishedGastposts} gepubliceerd</p>
					) : liveGastpostsInFlight > 0 ? (
						<p className="mt-0.5 text-[10px] text-gray-400">{liveGastpostsInFlight} lopend</p>
					) : null}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-emerald-700">{liveBacklinks}</p>
					<p className="text-xs text-gray-500">Live backlinks</p>
					{totalBacklinks > liveBacklinks && (
						<p className="mt-0.5 text-[10px] text-gray-400">{totalBacklinks} totaal</p>
					)}
				</div>
			</div>

			{/* Sub-navigation tabs — pers-filter-stijl */}
			<div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
				<Link
					href="/admin/outreach/verenigingen"
					className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Verenigingen ({totalDrafts})
				</Link>
				<Link
					href="/admin/outreach/citations"
					className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Citations ({totalCitations})
				</Link>
				<Link
					href="/admin/outreach/gastposts"
					className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Gastposts ({totalGastposts})
				</Link>
				<Link
					href="/admin/outreach/backlinks"
					className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Backlinks ({totalBacklinks})
				</Link>
			</div>

			{/* Per-kanaal kort overzicht */}
			{backlinkKindCounts.length > 0 && (
				<div className="rounded-lg border border-gray-200 bg-white p-5">
					<h2 className="text-sm font-semibold text-gray-900">Backlinks per kanaal</h2>
					<div className="mt-3 flex flex-wrap gap-2">
						{backlinkKindCounts.map((k) => (
							<span
								key={k.kind}
								className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-medium text-gray-700"
							>
								{k.kind}: {k.c}
							</span>
						))}
					</div>
				</div>
			)}

			{/* Status-breakdowns */}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h3 className="text-sm font-semibold text-gray-900">Verenigingen-drafts per status</h3>
					{draftCounts.length === 0 ? (
						<p className="mt-2 text-xs text-gray-400">Geen drafts</p>
					) : (
						<div className="mt-2 flex flex-wrap gap-1.5">
							{draftCounts.map((c) => (
								<span
									key={c.status}
									className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700"
								>
									{c.status}: {c.c}
								</span>
							))}
						</div>
					)}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h3 className="text-sm font-semibold text-gray-900">Citations per status</h3>
					{citationCounts.length === 0 ? (
						<p className="mt-2 text-xs text-gray-400">Geen citations</p>
					) : (
						<div className="mt-2 flex flex-wrap gap-1.5">
							{citationCounts.map((c) => (
								<span
									key={c.status}
									className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700"
								>
									{c.status}: {c.c}
								</span>
							))}
						</div>
					)}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h3 className="text-sm font-semibold text-gray-900">Gastposts per status</h3>
					{gastpostCounts.length === 0 ? (
						<p className="mt-2 text-xs text-gray-400">Geen gastposts</p>
					) : (
						<div className="mt-2 flex flex-wrap gap-1.5">
							{gastpostCounts.map((c) => (
								<span
									key={c.status}
									className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700"
								>
									{c.status}: {c.c}
								</span>
							))}
						</div>
					)}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h3 className="text-sm font-semibold text-gray-900">Backlinks per status</h3>
					{backlinkCounts.length === 0 ? (
						<p className="mt-2 text-xs text-gray-400">Geen backlinks</p>
					) : (
						<div className="mt-2 flex flex-wrap gap-1.5">
							{backlinkCounts.map((c) => (
								<span
									key={c.status}
									className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700"
								>
									{c.status}: {c.c}
								</span>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Roadmap */}
			<div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-5">
				<h2 className="text-sm font-semibold text-gray-700">Nog te bouwen</h2>
				<ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-gray-600">
					<li>
						<strong>Markdown-preview in gastposts</strong> — momenteel plain textarea voor
						artikel-inhoud; live render naast het schrijfvenster komt later.
					</li>
					<li>
						<strong>Performance-integratie</strong> — automatisch traffic/clicks per backlink
						ophalen via GSC-API of Ahrefs
					</li>
				</ul>
			</div>
		</div>
	);
}
