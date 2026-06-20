import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GastpostForm } from "../form";
import { PreviewTokenCard } from "../preview-token-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Gastpost — Admin",
};

interface GastpostRow {
	id: number;
	platform_name: string;
	platform_url: string | null;
	editor_name: string | null;
	editor_email: string | null;
	submission_url: string | null;
	article_title: string;
	article_excerpt: string | null;
	article_body: string | null;
	target_word_count: number | null;
	anchor_text_planned: string | null;
	status: string;
	pitched_at: number | null;
	accepted_at: number | null;
	published_at: number | null;
	published_url: string | null;
	resulting_backlink_id: number | null;
	notes: string | null;
	revisions_count: number;
	preview_token: string | null;
	preview_token_expires_at: number | null;
	preview_views_count: number;
	preview_last_viewed_at: number | null;
	created_at: number;
	updated_at: number;
}

function toDate(epoch: number | null): string {
	if (!epoch) return "";
	return new Date(epoch * 1000).toISOString().slice(0, 10);
}

export default async function GastpostDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) notFound();

	const row = sqlite.prepare("SELECT * FROM outreach_gastposts WHERE id = ?").get(id) as
		| GastpostRow
		| undefined;
	if (!row) notFound();

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3 text-sm">
				<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
					Outreach
				</Link>
				<span className="text-gray-300">/</span>
				<Link href="/admin/outreach/gastposts" className="text-gray-500 hover:text-gray-700">
					Gastposts
				</Link>
				<span className="text-gray-300">/</span>
				<span className="truncate font-medium text-gray-900">{row.article_title}</span>
			</div>

			<GastpostForm
				id={row.id}
				revisionsCount={row.revisions_count}
				initial={{
					platformName: row.platform_name,
					platformUrl: row.platform_url ?? "",
					editorName: row.editor_name ?? "",
					editorEmail: row.editor_email ?? "",
					submissionUrl: row.submission_url ?? "",
					articleTitle: row.article_title,
					articleExcerpt: row.article_excerpt ?? "",
					articleBody: row.article_body ?? "",
					targetWordCount: row.target_word_count?.toString() ?? "",
					anchorTextPlanned: row.anchor_text_planned ?? "",
					status: row.status,
					pitchedAt: toDate(row.pitched_at),
					acceptedAt: toDate(row.accepted_at),
					publishedAt: toDate(row.published_at),
					publishedUrl: row.published_url ?? "",
					resultingBacklinkId: row.resulting_backlink_id?.toString() ?? "",
					notes: row.notes ?? "",
				}}
			/>

			<PreviewTokenCard
				id={row.id}
				articleTitle={row.article_title}
				platformName={row.platform_name}
				editorName={row.editor_name}
				previewToken={row.preview_token}
				previewExpiresAt={row.preview_token_expires_at}
				previewViewsCount={row.preview_views_count}
				previewLastViewedAt={row.preview_last_viewed_at}
			/>

			<div className="rounded-lg border border-gray-200 bg-white p-4 text-xs text-gray-500">
				<div>Aangemaakt: {new Date(row.created_at * 1000).toLocaleString("nl-NL")}</div>
				<div>Laatst bijgewerkt: {new Date(row.updated_at * 1000).toLocaleString("nl-NL")}</div>
				<div>
					Revisie-rondes doorlopen: <strong>{row.revisions_count}</strong>
				</div>
			</div>
		</div>
	);
}
