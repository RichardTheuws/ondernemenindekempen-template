import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Gastposts — Admin",
};

interface GastpostRow {
	id: number;
	platform_name: string;
	platform_url: string | null;
	editor_name: string | null;
	article_title: string;
	target_word_count: number | null;
	anchor_text_planned: string | null;
	status: string;
	pitched_at: number | null;
	accepted_at: number | null;
	published_at: number | null;
	published_url: string | null;
	resulting_backlink_id: number | null;
	revisions_count: number;
	notes: string | null;
}

const STATUS_LABELS: Record<string, string> = {
	idea: "Idee",
	drafting: "Aan het schrijven",
	ready: "Klaar voor pitch",
	pitched: "Gepitcht",
	accepted: "Geaccepteerd",
	revisions: "Revisies gevraagd",
	published: "Gepubliceerd",
	rejected: "Afgewezen",
};

const STATUS_COLORS: Record<string, string> = {
	idea: "bg-gray-100 text-gray-700 border-gray-200",
	drafting: "bg-blue-50 text-blue-800 border-blue-200",
	ready: "bg-indigo-50 text-indigo-800 border-indigo-200",
	pitched: "bg-amber-50 text-amber-800 border-amber-200",
	accepted: "bg-teal-50 text-teal-800 border-teal-200",
	revisions: "bg-orange-50 text-orange-800 border-orange-200",
	published: "bg-emerald-50 text-emerald-800 border-emerald-200",
	rejected: "bg-red-50 text-red-700 border-red-200",
};

const STATUS_ORDER: Record<string, number> = {
	idea: 1,
	drafting: 2,
	ready: 3,
	pitched: 4,
	accepted: 5,
	revisions: 6,
	published: 7,
	rejected: 8,
};

export default async function GastpostsPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string; platform?: string }>;
}) {
	const { status: statusFilter, platform: platformFilter } = await searchParams;

	const whereParts: string[] = [];
	const params: (string | number)[] = [];
	if (statusFilter && statusFilter !== "alle") {
		whereParts.push("status = ?");
		params.push(statusFilter);
	}
	if (platformFilter && platformFilter !== "alle") {
		whereParts.push("platform_name = ?");
		params.push(platformFilter);
	}
	const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

	const rows = sqlite
		.prepare(
			`SELECT id, platform_name, platform_url, editor_name, article_title, target_word_count,
			        anchor_text_planned, status, pitched_at, accepted_at, published_at, published_url,
			        resulting_backlink_id, revisions_count, notes
			 FROM outreach_gastposts ${whereClause}
			 ORDER BY created_at DESC`,
		)
		.all(...params) as GastpostRow[];

	rows.sort((a, b) => (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99));

	const statusCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_gastposts GROUP BY status")
		.all() as { status: string; c: number }[];
	const platformCounts = sqlite
		.prepare(
			"SELECT platform_name, COUNT(*) as c FROM outreach_gastposts GROUP BY platform_name ORDER BY c DESC",
		)
		.all() as { platform_name: string; c: number }[];

	const totalCount = statusCounts.reduce((s, c) => s + c.c, 0);
	const draftingCount = statusCounts
		.filter((c) => ["idea", "drafting", "ready"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);
	const pitchedCount = statusCounts
		.filter((c) => ["pitched", "accepted", "revisions"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);
	const publishedCount = statusCounts.find((c) => c.status === "published")?.c ?? 0;
	const rejectedCount = statusCounts.find((c) => c.status === "rejected")?.c ?? 0;

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-3 text-sm">
					<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
						Outreach
					</Link>
					<span className="text-gray-300">/</span>
					<h1 className="text-xl font-bold text-gray-900">Gastposts</h1>
				</div>
				<Link
					href="/admin/outreach/gastposts/nieuw"
					className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
				>
					Nieuwe gastpost
				</Link>
			</div>

			<p className="text-sm text-gray-500">
				Pitch-naar-publicatie tracker voor gastartikelen op externe platforms zoals Frankwatching,
				Marketingfacts en Villamedia. Per artikel: idee → schrijven → pitch → publicatie. Koppel de
				live-link aan een backlinks-registry-record zodra het artikel online staat.
			</p>

			{/* Stats — pers-stijl 4-card grid */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalCount}</p>
					<p className="text-xs text-gray-500">Totaal</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-blue-700">{draftingCount}</p>
					<p className="text-xs text-gray-500">In voorbereiding</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-amber-700">{pitchedCount}</p>
					<p className="text-xs text-gray-500">Gepitcht / lopend</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-emerald-700">{publishedCount}</p>
					<p className="text-xs text-gray-500">Gepubliceerd</p>
					{rejectedCount > 0 && (
						<p className="mt-0.5 text-[10px] text-gray-400">{rejectedCount} afgewezen</p>
					)}
				</div>
			</div>

			{/* Status filter */}
			<div>
				<p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
					Filter op status
				</p>
				<div className="flex flex-wrap gap-2">
					<Link
						href={`/admin/outreach/gastposts${platformFilter ? `?platform=${platformFilter}` : ""}`}
						className={`rounded-full border px-3 py-1 text-xs font-medium ${
							!statusFilter || statusFilter === "alle"
								? "border-gray-900 bg-gray-900 text-white"
								: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						Alle ({totalCount})
					</Link>
					{statusCounts.map((c) => {
						const qs = new URLSearchParams();
						qs.set("status", c.status);
						if (platformFilter) qs.set("platform", platformFilter);
						return (
							<Link
								key={c.status}
								href={`/admin/outreach/gastposts?${qs.toString()}`}
								className={`rounded-full border px-3 py-1 text-xs font-medium ${
									statusFilter === c.status
										? "border-gray-900 bg-gray-900 text-white"
										: (STATUS_COLORS[c.status] ?? "border-gray-200 bg-white text-gray-700")
								}`}
							>
								{STATUS_LABELS[c.status] ?? c.status} ({c.c})
							</Link>
						);
					})}
				</div>
			</div>

			{/* Platform filter */}
			{platformCounts.length > 0 && (
				<div>
					<p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-500">
						Filter op platform
					</p>
					<div className="flex flex-wrap gap-2">
						<Link
							href={`/admin/outreach/gastposts${statusFilter ? `?status=${statusFilter}` : ""}`}
							className={`rounded-full border px-3 py-1 text-xs font-medium ${
								!platformFilter || platformFilter === "alle"
									? "border-gray-900 bg-gray-900 text-white"
									: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
							}`}
						>
							Alle platforms
						</Link>
						{platformCounts.map((p) => {
							const qs = new URLSearchParams();
							qs.set("platform", p.platform_name);
							if (statusFilter) qs.set("status", statusFilter);
							return (
								<Link
									key={p.platform_name}
									href={`/admin/outreach/gastposts?${qs.toString()}`}
									className={`rounded-full border px-3 py-1 text-xs font-medium ${
										platformFilter === p.platform_name
											? "border-gray-900 bg-gray-900 text-white"
											: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
									}`}
								>
									{p.platform_name} ({p.c})
								</Link>
							);
						})}
					</div>
				</div>
			)}

			{/* Rows */}
			{rows.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Nog geen gastposts geregistreerd.</p>
					<Link
						href="/admin/outreach/gastposts/nieuw"
						className="mt-2 inline-block text-sm text-gray-900 underline hover:text-gray-600"
					>
						Voeg je eerste gastpost toe
					</Link>
				</div>
			) : (
				<div className="space-y-2">
					{rows.map((r) => (
						<Link
							key={r.id}
							href={`/admin/outreach/gastposts/${r.id}`}
							className="block rounded-lg border border-gray-200 bg-white px-4 py-3 transition-colors hover:border-gray-300 hover:shadow-sm"
						>
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div className="min-w-0 flex-1">
									<div className="flex flex-wrap items-center gap-2">
										<span className="text-sm font-semibold text-gray-900">{r.article_title}</span>
										<span
											className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${
												STATUS_COLORS[r.status] ?? "bg-gray-100 text-gray-600"
											}`}
										>
											{STATUS_LABELS[r.status] ?? r.status}
										</span>
										<span className="rounded-full bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-600">
											{r.platform_name}
										</span>
										{r.revisions_count > 0 && (
											<span className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-medium text-orange-700">
												{r.revisions_count} {r.revisions_count === 1 ? "revisie" : "revisies"}
											</span>
										)}
										{r.resulting_backlink_id && (
											<span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
												backlink #{r.resulting_backlink_id}
											</span>
										)}
									</div>
									<div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
										{r.editor_name && <span>Contact: {r.editor_name}</span>}
										{r.target_word_count && <span>{r.target_word_count} woorden gepland</span>}
										{r.anchor_text_planned && (
											<span>
												Anker: <em className="text-gray-600">"{r.anchor_text_planned}"</em>
											</span>
										)}
										{r.pitched_at && (
											<span>
												Gepitcht: {new Date(r.pitched_at * 1000).toLocaleDateString("nl-NL")}
											</span>
										)}
										{r.published_at && (
											<span>
												Live: {new Date(r.published_at * 1000).toLocaleDateString("nl-NL")}
											</span>
										)}
									</div>
									{r.notes && <p className="mt-1 text-[11px] italic text-gray-500">{r.notes}</p>}
								</div>
							</div>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
