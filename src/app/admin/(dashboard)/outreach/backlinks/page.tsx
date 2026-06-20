import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Backlinks-registry — Admin",
};

interface BacklinkRow {
	id: number;
	kind: string;
	campaign: string | null;
	platform_name: string;
	backlink_url: string;
	target_url: string | null;
	anchor_text: string | null;
	rel_attribute: string;
	placed_at: number | null;
	status: string;
	performance_notes: string | null;
}

const STATUS_LABELS: Record<string, string> = {
	pending: "Wachtend",
	live: "Live",
	dead: "Verwijderd",
	lost: "Kwijt",
};

const STATUS_COLORS: Record<string, string> = {
	pending: "bg-amber-50 text-amber-800 border-amber-200",
	live: "bg-emerald-50 text-emerald-800 border-emerald-200",
	dead: "bg-red-50 text-red-700 border-red-200",
	lost: "bg-gray-50 text-gray-500 border-gray-200",
};

const KIND_LABELS: Record<string, string> = {
	verenigingen: "Verenigingen",
	gastpost: "Gastpost",
	citation: "Citation",
	press: "Pers",
	overig: "Overig",
};

const REL_COLORS: Record<string, string> = {
	dofollow: "bg-emerald-50 text-emerald-700",
	nofollow: "bg-gray-50 text-gray-600",
	unknown: "bg-gray-50 text-gray-500",
};

const STATUS_ORDER: Record<string, number> = {
	live: 1,
	pending: 2,
	lost: 3,
	dead: 4,
};

export default async function BacklinksPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string; kind?: string }>;
}) {
	const { status: statusFilter, kind: kindFilter } = await searchParams;

	const whereParts: string[] = [];
	const params: (string | number)[] = [];
	if (statusFilter && statusFilter !== "alle") {
		whereParts.push("status = ?");
		params.push(statusFilter);
	}
	if (kindFilter && kindFilter !== "alle") {
		whereParts.push("kind = ?");
		params.push(kindFilter);
	}
	const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

	const rows = sqlite
		.prepare(
			`SELECT id, kind, campaign, platform_name, backlink_url, target_url, anchor_text,
			        rel_attribute, placed_at, status, performance_notes
			 FROM outreach_backlinks ${whereClause}
			 ORDER BY COALESCE(placed_at, created_at) DESC`,
		)
		.all(...params) as BacklinkRow[];

	rows.sort((a, b) => {
		const order = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
		if (order !== 0) return order;
		return (b.placed_at ?? 0) - (a.placed_at ?? 0);
	});

	const statusCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_backlinks GROUP BY status")
		.all() as { status: string; c: number }[];
	const kindCounts = sqlite
		.prepare("SELECT kind, COUNT(*) as c FROM outreach_backlinks GROUP BY kind")
		.all() as { kind: string; c: number }[];
	const totalCount = statusCounts.reduce((s, r) => s + r.c, 0);
	const liveCount = statusCounts.find((c) => c.status === "live")?.c ?? 0;
	const pendingCount = statusCounts.find((c) => c.status === "pending")?.c ?? 0;
	const deadCount = statusCounts
		.filter((c) => ["dead", "lost"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);
	const dofollowCount = (
		sqlite
			.prepare("SELECT COUNT(*) as c FROM outreach_backlinks WHERE rel_attribute = 'dofollow'")
			.get() as { c: number }
	).c;

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-3 text-sm">
					<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
						Outreach
					</Link>
					<span className="text-gray-300">/</span>
					<h1 className="text-xl font-bold text-gray-900">Backlinks-registry</h1>
				</div>
				<Link
					href="/admin/outreach/backlinks/nieuw"
					className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
				>
					Nieuwe backlink
				</Link>
			</div>

			<p className="text-sm text-gray-500">
				Centraal overzicht van alle geplaatste links naar OIDK — uit verenigingen-outreach,
				persberichten, gastposts, citation-submissions, of spontane mentions. Handmatig in te
				voeren; later wellicht semi-automatisch via GSC-API.
			</p>

			{/* Stats — pers-stijl */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalCount}</p>
					<p className="text-xs text-gray-500">Totaal</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-emerald-700">{liveCount}</p>
					<p className="text-xs text-gray-500">Live</p>
					{dofollowCount > 0 && (
						<p className="mt-0.5 text-[10px] text-gray-400">{dofollowCount} dofollow</p>
					)}
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
					<p className="text-xs text-gray-500">Wachtend</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-red-600">{deadCount}</p>
					<p className="text-xs text-gray-500">Dead/lost</p>
				</div>
			</div>

			{/* Status filter */}
			<div className="flex flex-wrap gap-2">
				<Link
					href="/admin/outreach/backlinks"
					className={`rounded-full border px-3 py-1 text-xs font-medium ${
						!statusFilter || statusFilter === "alle"
							? "border-gray-900 bg-gray-900 text-white"
							: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
					}`}
				>
					Alle ({totalCount})
				</Link>
				{statusCounts.map((c) => (
					<Link
						key={c.status}
						href={`/admin/outreach/backlinks?status=${c.status}${kindFilter ? `&kind=${kindFilter}` : ""}`}
						className={`rounded-full border px-3 py-1 text-xs font-medium ${
							statusFilter === c.status
								? "border-gray-900 bg-gray-900 text-white"
								: (STATUS_COLORS[c.status] ?? "border-gray-200 bg-white text-gray-700")
						}`}
					>
						{STATUS_LABELS[c.status] ?? c.status} ({c.c})
					</Link>
				))}
			</div>

			{/* Kind filter */}
			{kindCounts.length > 0 && (
				<div className="flex flex-wrap gap-2">
					<span className="text-[11px] font-medium text-gray-500">Kanaal:</span>
					<Link
						href={`/admin/outreach/backlinks${statusFilter ? `?status=${statusFilter}` : ""}`}
						className={`rounded-full border px-2 py-0.5 text-[11px] ${
							!kindFilter || kindFilter === "alle"
								? "border-gray-700 bg-gray-700 text-white"
								: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						alle
					</Link>
					{kindCounts.map((k) => (
						<Link
							key={k.kind}
							href={`/admin/outreach/backlinks?kind=${k.kind}${statusFilter ? `&status=${statusFilter}` : ""}`}
							className={`rounded-full border px-2 py-0.5 text-[11px] ${
								kindFilter === k.kind
									? "border-gray-700 bg-gray-700 text-white"
									: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
							}`}
						>
							{KIND_LABELS[k.kind] ?? k.kind} ({k.c})
						</Link>
					))}
				</div>
			)}

			{/* Rows */}
			{rows.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Nog geen backlinks geregistreerd.</p>
					<Link
						href="/admin/outreach/backlinks/nieuw"
						className="mt-2 inline-block text-sm text-gray-900 underline hover:text-gray-600"
					>
						Voer je eerste backlink in
					</Link>
				</div>
			) : (
				<div className="space-y-2">
					{rows.map((r) => (
						<Link
							key={r.id}
							href={`/admin/outreach/backlinks/${r.id}`}
							className="block rounded-lg border border-gray-200 bg-white px-4 py-3 transition-colors hover:border-gray-300 hover:shadow-sm"
						>
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div className="min-w-0 flex-1">
									<div className="flex flex-wrap items-center gap-2">
										<span className="text-sm font-semibold text-gray-900">{r.platform_name}</span>
										<span
											className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_COLORS[r.status] ?? "bg-gray-100 text-gray-600"}`}
										>
											{STATUS_LABELS[r.status] ?? r.status}
										</span>
										<span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
											{KIND_LABELS[r.kind] ?? r.kind}
										</span>
										<span
											className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${REL_COLORS[r.rel_attribute] ?? REL_COLORS.unknown}`}
										>
											{r.rel_attribute}
										</span>
									</div>
									<p className="mt-1 truncate text-xs text-blue-600 underline">{r.backlink_url}</p>
									<div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
										{r.anchor_text && (
											<span>
												Anker: <em>{r.anchor_text}</em>
											</span>
										)}
										{r.target_url && <span>→ {r.target_url}</span>}
										{r.placed_at && (
											<span>
												Geplaatst: {new Date(r.placed_at * 1000).toLocaleDateString("nl-NL")}
											</span>
										)}
										{r.campaign && <span>campagne: {r.campaign}</span>}
									</div>
									{r.performance_notes && (
										<p className="mt-1 text-[11px] italic text-gray-500">{r.performance_notes}</p>
									)}
								</div>
							</div>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
