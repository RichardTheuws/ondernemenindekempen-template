import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Citations — Admin",
};

interface CitationRow {
	id: number;
	platform_name: string;
	platform_url: string | null;
	submission_url: string | null;
	submission_method: string;
	status: string;
	submitted_at: number | null;
	accepted_at: number | null;
	live_at: number | null;
	resulting_backlink_id: number | null;
	notes: string | null;
}

const STATUS_LABELS: Record<string, string> = {
	todo: "Te doen",
	submitted: "Ingediend",
	accepted: "Geaccepteerd",
	rejected: "Afgewezen",
	live: "Live",
	dead: "Verwijderd",
};

const STATUS_COLORS: Record<string, string> = {
	todo: "bg-gray-100 text-gray-700 border-gray-200",
	submitted: "bg-amber-50 text-amber-800 border-amber-200",
	accepted: "bg-blue-50 text-blue-800 border-blue-200",
	rejected: "bg-red-50 text-red-700 border-red-200",
	live: "bg-emerald-50 text-emerald-800 border-emerald-200",
	dead: "bg-gray-50 text-gray-500 border-gray-200",
};

const METHOD_LABELS: Record<string, string> = {
	form: "Formulier",
	email: "E-mail",
	api: "API",
	manual: "Handmatig",
};

const STATUS_ORDER: Record<string, number> = {
	todo: 1,
	submitted: 2,
	accepted: 3,
	live: 4,
	rejected: 5,
	dead: 6,
};

export default async function CitationsPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string }>;
}) {
	const { status: statusFilter } = await searchParams;

	const whereParts: string[] = [];
	const params: (string | number)[] = [];
	if (statusFilter && statusFilter !== "alle") {
		whereParts.push("status = ?");
		params.push(statusFilter);
	}
	const whereClause = whereParts.length > 0 ? `WHERE ${whereParts.join(" AND ")}` : "";

	const rows = sqlite
		.prepare(
			`SELECT id, platform_name, platform_url, submission_url, submission_method, status,
			        submitted_at, accepted_at, live_at, resulting_backlink_id, notes
			 FROM outreach_citations ${whereClause}
			 ORDER BY created_at DESC`,
		)
		.all(...params) as CitationRow[];

	rows.sort((a, b) => (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99));

	const statusCounts = sqlite
		.prepare("SELECT status, COUNT(*) as c FROM outreach_citations GROUP BY status")
		.all() as { status: string; c: number }[];
	const totalCount = statusCounts.reduce((s, c) => s + c.c, 0);
	const todoCount = statusCounts.find((c) => c.status === "todo")?.c ?? 0;
	const submittedCount = statusCounts.find((c) => c.status === "submitted")?.c ?? 0;
	const liveCount = statusCounts.find((c) => c.status === "live")?.c ?? 0;
	const rejectedDeadCount = statusCounts
		.filter((c) => ["rejected", "dead"].includes(c.status))
		.reduce((s, c) => s + c.c, 0);

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-3 text-sm">
					<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
						Outreach
					</Link>
					<span className="text-gray-300">/</span>
					<h1 className="text-xl font-bold text-gray-900">Citations</h1>
				</div>
				<Link
					href="/admin/outreach/citations/nieuw"
					className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
				>
					Nieuwe citation
				</Link>
			</div>

			<p className="text-sm text-gray-500">
				Directory- en aggregator-submissions (Drimble, Eerselvoorelkaar, MKB-bedrijvengids, lokale
				gemeente-portals, etc.). Houd hier bij wat ingediend is, wat geaccepteerd is, en welke
				daadwerkelijk een live link opleveren — die laatste koppel je aan een
				backlinks-registry-record.
			</p>

			{/* Stats */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalCount}</p>
					<p className="text-xs text-gray-500">Totaal</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-700">{todoCount}</p>
					<p className="text-xs text-gray-500">Te doen</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-amber-700">{submittedCount}</p>
					<p className="text-xs text-gray-500">Ingediend</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-emerald-700">{liveCount}</p>
					<p className="text-xs text-gray-500">Live</p>
					{rejectedDeadCount > 0 && (
						<p className="mt-0.5 text-[10px] text-gray-400">{rejectedDeadCount} rejected/dead</p>
					)}
				</div>
			</div>

			{/* Status filter */}
			<div className="flex flex-wrap gap-2">
				<Link
					href="/admin/outreach/citations"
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
						href={`/admin/outreach/citations?status=${c.status}`}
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

			{/* Rows */}
			{rows.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Nog geen citations geregistreerd.</p>
					<Link
						href="/admin/outreach/citations/nieuw"
						className="mt-2 inline-block text-sm text-gray-900 underline hover:text-gray-600"
					>
						Voeg je eerste citation toe
					</Link>
				</div>
			) : (
				<div className="space-y-2">
					{rows.map((r) => (
						<Link
							key={r.id}
							href={`/admin/outreach/citations/${r.id}`}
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
										<span className="rounded-full bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-600">
											{METHOD_LABELS[r.submission_method] ?? r.submission_method}
										</span>
										{r.resulting_backlink_id && (
											<span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
												backlink #{r.resulting_backlink_id}
											</span>
										)}
									</div>
									<div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-gray-500">
										{r.platform_url && (
											<span className="text-blue-600 underline">{r.platform_url}</span>
										)}
										{r.submitted_at && (
											<span>
												Ingediend: {new Date(r.submitted_at * 1000).toLocaleDateString("nl-NL")}
											</span>
										)}
										{r.live_at && (
											<span>Live: {new Date(r.live_at * 1000).toLocaleDateString("nl-NL")}</span>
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
