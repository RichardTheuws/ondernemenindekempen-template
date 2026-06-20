import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { type RssItem, buildRssFeed, stripHtml, truncate } from "@/lib/syndication/rss";
import { and, desc, isNotNull, lte } from "drizzle-orm";

// Time-dependent filter (publishedAt <= now) requires runtime rendering;
// see `.claude/agents/memory/shared.md` (v1.34.2 fix).
export const dynamic = "force-dynamic";

const MAX_ITEMS = 30;

const FEED_TITLE = "Ondernemen in de Kempen — Kennisbank";
const FEED_DESCRIPTION =
	"Kennisartikelen voor ondernemers in de Kempen — subsidies, juridisch, fiscaal, marketing en meer.";
const COPYRIGHT = "CC-BY-4.0 — Vrij te gebruiken met bronvermelding (ondernemenindekempen.nl).";

function absoluteUrl(path: string): string {
	if (!path) return SITE_URL;
	if (path.startsWith("http")) return path;
	return `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}

export async function GET() {
	const now = new Date();

	const rows = db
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
		.orderBy(desc(articles.publishedAt))
		.limit(MAX_ITEMS)
		.all();

	const items: RssItem[] = rows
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
		}));

	const xml = buildRssFeed(
		{
			title: FEED_TITLE,
			link: `${SITE_URL}/kennisbank`,
			description: FEED_DESCRIPTION,
			feedUrl: `${SITE_URL}/feed-kennisbank.xml`,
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
