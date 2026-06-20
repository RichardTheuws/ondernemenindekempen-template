import { SITE_URL } from "@/lib/constants";
import { db, sqlite } from "@/lib/db";
import { events, articles, businesses, entityNews } from "@/lib/db/schema";
import { GEMEENTEN, getGemeenten } from "@/lib/gemeenten";
import { and, eq, isNotNull, lte, sql } from "drizzle-orm";
import type { MetadataRoute } from "next";

// Combo-pagina drempel voor sitemap-inclusie. Onder deze waarde krijgt de pagina
// noindex,follow op pagina-niveau en hoort dus niet in de sitemap.
// Zie docs/seo/2026-04-25/05-local-seo-en-entity-strategy.md §2.1
const COMBO_SITEMAP_MIN = 10;

// Force runtime generation so sitemap uses the production DB
export const dynamic = "force-dynamic";

// Only include businesses with meaningful content. Aligned met page-level
// thin-page robots logica in bedrijvengids/[slug]/page.tsx (v1.52.4):
// longDesc >= 500 chars OR logo OR website.
const INDEXABLE_BUSINESS = sql`${businesses.status} = 'active' AND (length(${businesses.longDescription}) >= 500 OR (${businesses.logoUrl} IS NOT NULL AND ${businesses.logoUrl} != '') OR (${businesses.website} IS NOT NULL AND ${businesses.website} != ''))`;

function safeDate(d: Date | null | undefined, fallback: Date): Date {
	if (!d || Number.isNaN(new Date(d).getTime())) return fallback;
	return d;
}

/**
 * Single sitemap with all pages (~2K URLs, well under 50K limit).
 * Includes: static pages, categories, regions, articles, events, news, and
 * indexable businesses (those with description, logo, or contact info).
 */
export default function sitemap(): MetadataRoute.Sitemap {
	const now = new Date();

	// Static pages
	const staticPages: MetadataRoute.Sitemap = [
		{ url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1 },
		{
			url: `${SITE_URL}/bedrijvengids`,
			lastModified: now,
			changeFrequency: "daily",
			priority: 0.9,
		},
		{ url: `${SITE_URL}/kennisbank`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
		{
			url: `${SITE_URL}/ondernemersverenigingen`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.7,
		},
		{ url: `${SITE_URL}/over-ons`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
		{ url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
		{ url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
		{ url: `${SITE_URL}/aanmelden`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
		{ url: `${SITE_URL}/de-kempen`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
		{
			url: `${SITE_URL}/de-kempen/nederlandse-kempen`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.7,
		},
		{
			url: `${SITE_URL}/de-kempen/belgische-kempen`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.7,
		},
		{
			url: `${SITE_URL}/de-kempen/de-peel`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.7,
		},
		{
			url: `${SITE_URL}/nieuwsbrief`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.5,
		},
		{ url: `${SITE_URL}/evenementen`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
		{
			url: `${SITE_URL}/voor-ondernemers`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.6,
		},
		{
			url: `${SITE_URL}/profiel-claimen`,
			lastModified: now,
			changeFrequency: "monthly",
			priority: 0.5,
		},
		{ url: `${SITE_URL}/nieuws`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
		// Hub-/info-pagina's die eerder ontbraken — zie rapport 03 §1.4 D.
		{ url: `${SITE_URL}/hulp`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
		{ url: `${SITE_URL}/over-ai`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
		{
			url: `${SITE_URL}/ontwikkeling`,
			lastModified: now,
			changeFrequency: "weekly",
			priority: 0.4,
		},
		{
			url: `${SITE_URL}/voorwaarden`,
			lastModified: now,
			changeFrequency: "yearly",
			priority: 0.3,
		},
		// Hub-pagina's met indexable=true die ontbraken in sitemap.
		{
			url: `${SITE_URL}/transparantie`,
			lastModified: now,
			changeFrequency: "weekly",
			priority: 0.5,
		},
		{
			url: `${SITE_URL}/roadmap`,
			lastModified: now,
			changeFrequency: "weekly",
			priority: 0.5,
		},
	];

	// Category pages — alleen categorieën met ≥1 actieve business opnemen.
	// Lege categorieën renderen "geen bedrijven gevonden" en zijn soft-404-candidates;
	// die horen niet in de sitemap. Zie Spoor 2 coverage-investigatie (mei 2026).
	const categoryPages: MetadataRoute.Sitemap = sqlite
		.prepare(
			`SELECT DISTINCT c.slug AS slug
			 FROM categories c
			 JOIN business_categories bc ON c.id = bc.category_id
			 JOIN businesses b ON b.id = bc.business_id
			 WHERE b.status = 'active'`,
		)
		.all()
		.map((c) => ({
			url: `${SITE_URL}/categorie/${(c as { slug: string }).slug}`,
			lastModified: now,
			changeFrequency: "weekly" as const,
			priority: 0.6,
		}));

	// Article pages
	const articlePages: MetadataRoute.Sitemap = db
		.select({ slug: articles.slug, updatedAt: articles.updatedAt })
		.from(articles)
		.where(and(isNotNull(articles.publishedAt), lte(articles.publishedAt, new Date())))
		.all()
		.map((a) => ({
			url: `${SITE_URL}/kennisbank/${a.slug}`,
			lastModified: safeDate(a.updatedAt, now),
			changeFrequency: "monthly" as const,
			priority: 0.6,
		}));

	// Regio pages
	const regioPages: MetadataRoute.Sitemap = [
		{
			url: `${SITE_URL}/regio`,
			lastModified: now,
			changeFrequency: "weekly" as const,
			priority: 0.8,
		},
		...GEMEENTEN.map((g) => ({
			url: `${SITE_URL}/regio/${g.slug}`,
			lastModified: now,
			changeFrequency: "weekly" as const,
			priority: 0.7,
		})),
	];

	// Event pages
	const nowTs = Math.floor(now.getTime() / 1000);
	const eventPages: MetadataRoute.Sitemap = db
		.select({ slug: events.slug, updatedAt: events.updatedAt })
		.from(events)
		.where(and(eq(events.status, "published"), sql`${events.startDate} >= ${nowTs}`))
		.all()
		.map((e) => ({
			url: `${SITE_URL}/evenementen/${e.slug}`,
			lastModified: safeDate(e.updatedAt, now),
			changeFrequency: "weekly" as const,
			priority: 0.6,
		}));

	// News pages
	const newsPages: MetadataRoute.Sitemap = db
		.select({ slug: entityNews.slug, updatedAt: entityNews.updatedAt })
		.from(entityNews)
		.where(
			and(
				eq(entityNews.status, "published"),
				isNotNull(entityNews.publishedAt),
				lte(entityNews.publishedAt, new Date()),
			),
		)
		.all()
		.map((n) => ({
			url: `${SITE_URL}/nieuws/${n.slug}`,
			lastModified: safeDate(n.updatedAt, now),
			changeFrequency: "monthly" as const,
			priority: 0.6,
		}));

	// Indexable business pages (only those with content)
	const businessPages: MetadataRoute.Sitemap = db
		.select({ slug: businesses.slug, updatedAt: businesses.updatedAt })
		.from(businesses)
		.where(INDEXABLE_BUSINESS)
		.orderBy(businesses.id)
		.all()
		.map((b) => ({
			url: `${SITE_URL}/bedrijvengids/${b.slug}`,
			lastModified: safeDate(b.updatedAt, new Date()),
			changeFrequency: "monthly" as const,
			priority: 0.7,
		}));

	// Combo-pagina's: /categorie/[slug]/[gemeente]. Alleen combinaties met
	// ≥ COMBO_SITEMAP_MIN actieve bedrijven worden opgenomen — onder die drempel staan
	// de pagina's al op `noindex,follow` (zie combo-page generateMetadata) en horen ze
	// niet in de sitemap.
	//
	// We tellen via dezelfde city→gemeente-mapping die generateStaticParams gebruikt
	// (raw SQL voor performance, ~32K rows), zodat sitemap en gerenderde pagina's niet
	// uit elkaar lopen.
	const comboPages: MetadataRoute.Sitemap = (() => {
		const gemeentenList = getGemeenten();
		if (gemeentenList.length === 0) return [];

		const cityToGemeente = new Map<string, string>();
		for (const g of gemeentenList) {
			for (const dorp of g.dorpen) {
				cityToGemeente.set(dorp.toLowerCase(), g.slug);
			}
		}

		const rows = sqlite
			.prepare(
				`SELECT c.slug AS category_slug, LOWER(b.city) AS city_lower
				 FROM business_categories bc
				 JOIN businesses b ON bc.business_id = b.id
				 JOIN categories c ON bc.category_id = c.id
				 WHERE b.status = 'active' AND b.city IS NOT NULL AND b.city != ''`,
			)
			.all() as { category_slug: string; city_lower: string }[];

		const countMap = new Map<string, number>();
		for (const row of rows) {
			const gemeenteSlug = cityToGemeente.get(row.city_lower);
			if (!gemeenteSlug) continue;
			const key = `${row.category_slug}::${gemeenteSlug}`;
			countMap.set(key, (countMap.get(key) ?? 0) + 1);
		}

		const out: MetadataRoute.Sitemap = [];
		for (const [key, count] of countMap) {
			if (count < COMBO_SITEMAP_MIN) continue;
			const [catSlug, gemSlug] = key.split("::");
			out.push({
				url: `${SITE_URL}/categorie/${catSlug}/${gemSlug}`,
				lastModified: now,
				changeFrequency: "weekly" as const,
				priority: 0.5,
			});
		}
		return out;
	})();

	return [
		...staticPages,
		...categoryPages,
		...articlePages,
		...regioPages,
		...eventPages,
		...newsPages,
		...businessPages,
		...comboPages,
	];
}
