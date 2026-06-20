import { sqlite } from "@/lib/db";
import { renderArticleMarkdown } from "@/lib/preview/render-article-markdown";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Preview — gastpost",
	robots: { index: false, follow: false, nocache: true },
};

interface GastpostPreviewRow {
	id: number;
	platform_name: string;
	editor_name: string | null;
	article_title: string;
	article_excerpt: string | null;
	article_body: string | null;
	target_word_count: number | null;
	preview_token_expires_at: number | null;
	preview_views_count: number;
	updated_at: number;
}

function isExpired(expiresAt: number | null): boolean {
	if (!expiresAt) return false;
	return Date.now() / 1000 > expiresAt;
}

function formatDate(epoch: number): string {
	return new Date(epoch * 1000).toLocaleDateString("nl-NL", {
		day: "2-digit",
		month: "long",
		year: "numeric",
	});
}

export default async function GastpostPreviewPage({
	params,
}: {
	params: Promise<{ token: string }>;
}) {
	const { token } = await params;
	if (!token || token.length < 16 || token.length > 64) notFound();

	const row = sqlite
		.prepare(
			`SELECT id, platform_name, editor_name, article_title, article_excerpt,
			        article_body, target_word_count, preview_token_expires_at,
			        preview_views_count, updated_at
			 FROM outreach_gastposts
			 WHERE preview_token = ?`,
		)
		.get(token) as GastpostPreviewRow | undefined;

	if (!row || !row.article_body) notFound();
	if (isExpired(row.preview_token_expires_at)) notFound();

	sqlite
		.prepare(
			`UPDATE outreach_gastposts
			 SET preview_views_count = preview_views_count + 1,
			     preview_last_viewed_at = ?
			 WHERE id = ?`,
		)
		.run(Math.floor(Date.now() / 1000), row.id);

	const html = renderArticleMarkdown(row.article_body);

	return (
		<article className="mx-auto max-w-3xl px-6 py-12">
			<header className="mb-10 border-b border-gray-200 pb-8">
				<p className="mb-3 text-xs uppercase tracking-wider text-gray-500">
					Pre-publicatie voor {row.platform_name}
					{row.editor_name ? ` · t.a.v. ${row.editor_name}` : ""}
				</p>
				<h1 className="font-serif text-4xl leading-tight text-gray-900">{row.article_title}</h1>
				{row.article_excerpt ? (
					<p className="mt-4 text-lg leading-relaxed text-gray-600">{row.article_excerpt}</p>
				) : null}
				<p className="mt-6 text-xs text-gray-400">
					Laatst bijgewerkt: {formatDate(row.updated_at)}
					{row.target_word_count ? ` · streeflengte ~${row.target_word_count} woorden` : ""}
				</p>
			</header>
			<div
				className="prose prose-gray max-w-none prose-headings:font-serif prose-h1:hidden prose-a:text-blue-700 prose-table:text-sm"
				dangerouslySetInnerHTML={{ __html: html }}
			/>
			<footer className="mt-16 border-t border-gray-200 pt-6 text-xs text-gray-400">
				Preview-link · view #{row.preview_views_count + 1} · niet voor herpublicatie zonder
				toestemming van Richard Theuws
			</footer>
		</article>
	);
}
