import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Outreach Verenigingen — Admin",
};

interface DraftRow {
	id: number;
	campaign: string;
	slug: string;
	template_id: string;
	to_email: string;
	voornaam: string | null;
	subject_rendered: string;
	status: string;
	notes: string | null;
	sent_at: number | null;
	created_at: number;
	association_name: string | null;
	association_location: string | null;
}

const STATUS_LABELS: Record<string, string> = {
	draft: "Concept",
	approved: "Goedgekeurd",
	sent: "Verstuurd",
	bounced: "Bounced",
	responded: "Gereageerd",
	published: "Gepubliceerd",
	skipped: "Overgeslagen",
};

const STATUS_COLORS: Record<string, string> = {
	draft: "bg-gray-100 text-gray-700 border-gray-200",
	approved: "bg-amber-50 text-amber-800 border-amber-200",
	sent: "bg-blue-50 text-blue-800 border-blue-200",
	bounced: "bg-red-50 text-red-700 border-red-200",
	responded: "bg-purple-50 text-purple-800 border-purple-200",
	published: "bg-emerald-50 text-emerald-700 border-emerald-200",
	skipped: "bg-gray-50 text-gray-500 border-gray-200",
};

const STATUS_ORDER: Record<string, number> = {
	draft: 1,
	approved: 2,
	bounced: 3,
	sent: 4,
	responded: 5,
	published: 6,
	skipped: 7,
};

export default async function OutreachVerenigingenPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string; campaign?: string }>;
}) {
	const { status: statusFilter, campaign: campaignFilter } = await searchParams;

	const whereParts: string[] = [];
	const params: (string | number)[] = [];
	if (statusFilter && statusFilter !== "alle") {
		whereParts.push("od.status = ?");
		params.push(statusFilter);
	}
	if (campaignFilter) {
		whereParts.push("od.campaign = ?");
		params.push(campaignFilter);
	}
	const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

	const drafts = sqlite
		.prepare(
			`SELECT od.id, od.campaign, od.slug, od.template_id, od.to_email, od.voornaam,
			        od.subject_rendered, od.status, od.notes, od.sent_at, od.created_at,
			        a.name as association_name, a.location as association_location
			 FROM outreach_drafts od
			 LEFT JOIN associations a ON a.id = od.association_id
			 ${whereClause}
			 ORDER BY od.created_at DESC`,
		)
		.all(...params) as DraftRow[];

	// Sort in-memory by status order (SQL CASE was getting verbose)
	drafts.sort((a, b) => {
		const ord = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
		if (ord !== 0) return ord;
		return (a.association_name ?? "").localeCompare(b.association_name ?? "");
	});

	const counts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_drafts GROUP BY status ORDER BY status")
		.all() as { status: string; c: number }[];

	const campaigns = sqlite
		.prepare(
			"SELECT campaign, COUNT(*) as c FROM outreach_drafts GROUP BY campaign ORDER BY campaign DESC",
		)
		.all() as { campaign: string; c: number }[];

	const totalCount = counts.reduce((sum, r) => sum + r.c, 0);

	const draftCount = counts.find((c) => c.status === "draft")?.c ?? 0;
	const approvedCount = counts.find((c) => c.status === "approved")?.c ?? 0;
	const sentCount = counts
		.filter((c) => ["sent", "responded", "published"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);
	const respondedCount = counts.find((c) => c.status === "responded")?.c ?? 0;

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-3 text-sm">
					<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
						Outreach
					</Link>
					<span className="text-gray-300">/</span>
					<h1 className="text-xl font-bold text-gray-900">Verenigingen</h1>
				</div>
			</div>

			<p className="text-sm text-gray-500">
				Per-ontvanger gepersonaliseerde mails. Review en approve voordat je verstuurt.
			</p>

			{/* Stats — pers-stijl */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalCount}</p>
					<p className="text-xs text-gray-500">Totaal</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-700">{draftCount}</p>
					<p className="text-xs text-gray-500">Concept</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-amber-700">{approvedCount}</p>
					<p className="text-xs text-gray-500">Goedgekeurd</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-emerald-700">{sentCount}</p>
					<p className="text-xs text-gray-500">Verstuurd</p>
					{respondedCount > 0 && (
						<p className="mt-0.5 text-[10px] text-gray-400">{respondedCount} gereageerd</p>
					)}
				</div>
			</div>

			{/* Status counts */}
			<div className="flex flex-wrap gap-2">
				<Link
					href="/admin/outreach/verenigingen"
					className={`rounded-full border px-3 py-1 text-xs font-medium ${
						!statusFilter || statusFilter === "alle"
							? "border-gray-900 bg-gray-900 text-white"
							: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
					}`}
				>
					Alle ({totalCount})
				</Link>
				{counts.map((c) => (
					<Link
						key={c.status}
						href={`/admin/outreach/verenigingen?status=${c.status}`}
						className={`rounded-full border px-3 py-1 text-xs font-medium ${
							statusFilter === c.status
								? "border-gray-900 bg-gray-900 text-white"
								: `${STATUS_COLORS[c.status] ?? "border-gray-200 bg-white text-gray-700"} hover:opacity-80`
						}`}
					>
						{STATUS_LABELS[c.status] ?? c.status} ({c.c})
					</Link>
				))}
			</div>

			{/* Campaigns */}
			{campaigns.length > 1 && (
				<div className="text-xs text-gray-500">
					Campagnes:{" "}
					{campaigns.map((c) => (
						<Link
							key={c.campaign}
							href={`/admin/outreach/verenigingen?campaign=${c.campaign}`}
							className="ml-2 underline hover:text-gray-700"
						>
							{c.campaign} ({c.c})
						</Link>
					))}
				</div>
			)}

			{/* Draft list */}
			{drafts.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen drafts gevonden voor deze filter.</p>
					<p className="mt-2 text-xs text-gray-400">
						Seed via: <code>tsx scripts/outreach-verenigingen.ts</code>
					</p>
				</div>
			) : (
				<div className="space-y-2">
					{drafts.map((d) => (
						<Link
							key={d.id}
							href={`/admin/outreach/verenigingen/${d.id}`}
							className="block rounded-lg border border-gray-200 bg-white px-4 py-3 transition-colors hover:border-gray-300 hover:shadow-sm"
						>
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-2">
										<span className="text-sm font-semibold text-gray-900">
											{d.association_name ?? d.slug}
										</span>
										<span
											className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
												STATUS_COLORS[d.status] ?? "bg-gray-100 text-gray-600"
											}`}
										>
											{STATUS_LABELS[d.status] ?? d.status}
										</span>
										<span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
											Template {d.template_id}
										</span>
									</div>
									<p className="mt-1 truncate text-xs text-gray-600">{d.subject_rendered}</p>
									<div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-gray-400">
										<span>{d.to_email}</span>
										{d.voornaam && <span>aanhef: {d.voornaam}</span>}
										{d.association_location && <span>{d.association_location}</span>}
										{d.sent_at && (
											<span>
												Verstuurd: {new Date(d.sent_at * 1000).toLocaleDateString("nl-NL")}
											</span>
										)}
									</div>
									{d.notes && <p className="mt-1 text-[11px] italic text-gray-500">{d.notes}</p>}
								</div>
							</div>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
