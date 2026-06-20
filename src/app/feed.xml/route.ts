import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { articles, entityNews } from "@/lib/db/schema";
import { type RssItem, buildRssFeed, stripHtml, truncate } from "@/lib/syndication/rss";
import { and, eq, isNotNull, lte } from "drizzle-orm";

// Time-dependent filter (publishedAt <= now) requires runtime rendering;
// otherwise Next.js caches the build-time HTML and future-dated items
// never appear. See `.claude/agents/memory/shared.md` (v1.34.2 fix).
export const dynamic = "force-dynamic";

const MAX_ITEMS = 30;

const FEED_TITLE = "Ondernemen in de Kempen — Alle publicaties";
const FEED_DESCRIPTION =
	"Nieuws en kennisartikelen over ondernemen in de Kempen — gratis, non-profit bedrijvengids voor de Kempen.";
const COPYRIGHT = "CC-BY-4.0 — Vrij te gebruiken met bronvermelding (ondernemenindekempen.nl).";

function absoluteUrl(path: string): string {
	if (!path) return SITE_URL;
	if (path.startsWith("http")) return path;
	return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export async function GET() {
	const now = new Date();

	const newsRows = db
		.select({
			slug: entityNews.slug,
			title: entityNews.title,
			content: entityNews.content,
			publishedAt: entityNews.publishedAt,
			imageUrl: entityNews.imageUrl,
		})
		.from(entityNews)
		.where(
			and(
				eq(entityNews.status, "published"),
				isNotNull(entityNews.publishedAt),
				lte(entityNews.publishedAt, now),
			),
		)
		.all();

	const articleRows = db
		.select({
			slug: articles.slug,
			title: articles.title,
			excerpt: articles.excerpt,
			content: articles.content,
			author: articles.author,
			category: articles.category,
			featuredImage: articles.featuredImage,
			publishedAt: articles.publishedAt,
		})
		.from(articles)
		.where(and(isNotNull(articles.publishedAt), lte(articles.publishedAt, now)))
		.all();

	const items: RssItem[] = [
		...newsRows
			.filter((r) => r.publishedAt)
			.map<RssItem>((r) => ({
				title: r.title,
				link: `${SITE_URL}/nieuws/${r.slug}`,
				description: truncate(stripHtml(r.content), 200),
				contentEncoded: r.content,
				pubDate: r.publishedAt as Date,
				category: "Nieuws",
				imageUrl: r.imageUrl ? absoluteUrl(r.imageUrl) : undefined,
			})),
		...articleRows
			.filter((r) => r.publishedAt)
			.map<RssItem>((r) => ({
				title: r.title,
				link: `${SITE_URL}/kennisbank/${r.slug}`,
				description: truncate(stripHtml(r.excerpt ?? r.content), 200),
				contentEncoded: r.content,
				pubDate: r.publishedAt as Date,
				category: r.category,
				creator: r.author,
				imageUrl: r.featuredImage ? absoluteUrl(r.featuredImage) : undefined,
			})),
	]
		.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime())
		.slice(0, MAX_ITEMS);

	const xml = buildRssFeed(
		{
			title: FEED_TITLE,
			link: SITE_URL,
			description: FEED_DESCRIPTION,
			feedUrl: `${SITE_URL}/feed.xml`,
			imageUrl: `${SITE_URL}/uploads/pages/og-homepage.webp`,
			language: "nl-NL",
			copyright: COPYRIGHT,
		},
		items,
	);

	return new Response(xml, {
		status: 200,
		headers: {
			"Content-Type": "application/rss+xml; charset=utf-8",
			"Cache-Control": "public, max-age=600, stale-while-revalidate=3600",
		},
	});
}
