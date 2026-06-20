import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DraftEditor } from "./editor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Outreach Draft — Admin",
};

interface DraftRow {
	id: number;
	campaign: string;
	slug: string;
	association_id: number | null;
	template_id: string;
	to_email: string;
	voornaam: string | null;
	subject_rendered: string;
	body_rendered: string;
	status: string;
	notes: string | null;
	response_notes: string | null;
	published_url: string | null;
	approved_at: number | null;
	sent_at: number | null;
	created_at: number;
	updated_at: number;
	association_name: string | null;
	association_location: string | null;
	association_url: string | null;
}

const STATUS_LABELS: Record<string, string> = {
	draft: "Concept",
	approved: "Goedgekeurd (klaar voor verzending)",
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

export default async function DraftDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const draftId = Number(id);
	if (!Number.isFinite(draftId)) notFound();

	const draft = sqlite
		.prepare(
			`SELECT od.*, a.name as association_name, a.location as association_location, a.url as association_url
			 FROM outreach_drafts od
			 LEFT JOIN associations a ON a.id = od.association_id
			 WHERE od.id = ?`,
		)
		.get(draftId) as DraftRow | undefined;

	if (!draft) notFound();

	const badge = STATUS_COLORS[draft.status] ?? STATUS_COLORS.draft;
	const fromAddress = "Richard Theuws <info@ondernemenindekempen.nl>";

	return (
		<div className="space-y-6">
			{/* Breadcrumbs */}
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-3 text-sm">
					<Link href="/admin/outreach/verenigingen" className="text-gray-500 hover:text-gray-700">
						Outreach Verenigingen
					</Link>
					<span className="text-gray-300">/</span>
					<span className="font-medium text-gray-900">{draft.association_name ?? draft.slug}</span>
				</div>
				<span className={`inline-block rounded-full border px-3 py-1 text-xs font-medium ${badge}`}>
					{STATUS_LABELS[draft.status] ?? draft.status}
				</span>
			</div>

			{/* Mail preview — mail-client stijl */}
			<article className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<div className="border-b border-gray-200 bg-gray-50 px-5 py-3 text-xs">
					<div className="grid grid-cols-[60px_1fr] gap-1 text-gray-600">
						<span className="text-gray-400">Van:</span>
						<span className="font-medium text-gray-900">{fromAddress}</span>
						<span className="text-gray-400">Aan:</span>
						<span className="font-medium text-gray-900">{draft.to_email}</span>
						<span className="text-gray-400">Reply-To:</span>
						<span className="text-gray-700">info@ondernemenindekempen.nl</span>
						<span className="text-gray-400">Onderwerp:</span>
						<span className="font-medium text-gray-900">{draft.subject_rendered}</span>
					</div>
				</div>
				<div className="px-6 py-6">
					<pre className="whitespace-pre-wrap break-words font-sans text-[14px] leading-relaxed text-gray-800">
						{draft.body_rendered}
					</pre>
				</div>
			</article>

			{/* Meta-info */}
			<div className="grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-white p-4 text-xs sm:grid-cols-4">
				<div>
					<div className="text-gray-400">Template</div>
					<div className="font-semibold text-gray-900">{draft.template_id}</div>
				</div>
				<div>
					<div className="text-gray-400">Campagne</div>
					<div className="font-mono text-[11px] text-gray-700">{draft.campaign}</div>
				</div>
				<div>
					<div className="text-gray-400">Vereniging</div>
					<div className="text-gray-700">
						{draft.association_url ? (
							<a
								href={draft.association_url}
								target="_blank"
								rel="noopener noreferrer"
								className="underline hover:text-blue-600"
							>
								{draft.association_name ?? draft.slug}
							</a>
						) : (
							(draft.association_name ?? draft.slug)
						)}
					</div>
				</div>
				<div>
					<div className="text-gray-400">Aangemaakt</div>
					<div className="text-gray-700">
						{new Date(draft.created_at * 1000).toLocaleString("nl-NL")}
					</div>
				</div>
				{draft.notes && (
					<div className="col-span-2 sm:col-span-4">
						<div className="text-gray-400">Notes uit seed</div>
						<div className="italic text-gray-600">{draft.notes}</div>
					</div>
				)}
				{draft.response_notes && (
					<div className="col-span-2 sm:col-span-4">
						<div className="text-gray-400">Response-notes</div>
						<div className="text-gray-700">{draft.response_notes}</div>
					</div>
				)}
				{draft.published_url && (
					<div className="col-span-2 sm:col-span-4">
						<div className="text-gray-400">Published URL</div>
						<a
							href={draft.published_url}
							target="_blank"
							rel="noopener noreferrer"
							className="text-blue-600 underline"
						>
							{draft.published_url}
						</a>
					</div>
				)}
			</div>

			{/* Editor + actions */}
			<DraftEditor
				id={draft.id}
				status={draft.status}
				subject={draft.subject_rendered}
				body={draft.body_rendered}
				toEmail={draft.to_email}
				responseNotes={draft.response_notes ?? ""}
				publishedUrl={draft.published_url ?? ""}
			/>
		</div>
	);
}
