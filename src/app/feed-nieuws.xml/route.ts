import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { entityNews } from "@/lib/db/schema";
import { type RssItem, buildRssFeed, stripHtml, truncate } from "@/lib/syndication/rss";
import { and, desc, eq, isNotNull, lte } from "drizzle-orm";

// Time-dependent filter (publishedAt <= now) requires runtime rendering;
// see `.claude/agents/memory/shared.md` (v1.34.2 fix).
export const dynamic = "force-dynamic";

const MAX_ITEMS = 30;

const FEED_TITLE = "Ondernemen in de Kempen — Nieuws";
const FEED_DESCRIPTION = "Nieuws van ondernemers, verenigingen en gemeenten in de Kempen.";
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
		.orderBy(desc(entityNews.publishedAt))
		.limit(MAX_ITEMS)
		.all();

	const items: RssItem[] = rows
		.filter((r) => r.publishedAt)
		.map<RssItem>((r) => ({
			title: r.title,
			link: `${SITE_URL}/nieuws/${r.slug}`,
			description: truncate(stripHtml(r.content), 200),
			contentEncoded: r.content,
			pubDate: r.publishedAt as Date,
			category: "Nieuws",
			imageUrl: r.imageUrl ? absoluteUrl(r.imageUrl) : undefined,
		}));

	const xml = buildRssFeed(
		{
			title: FEED_TITLE,
			link: `${SITE_URL}/nieuws`,
			description: FEED_DESCRIPTION,
			feedUrl: `${SITE_URL}/feed-nieuws.xml`,
			imageUrl: `${SITE_URL}/uploads/pages/og-nieuws.webp`,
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
