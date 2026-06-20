import BusinessCard from "@/components/business-card";
import InstantSearch from "@/components/instant-search";
import NewsletterSignup from "@/components/newsletter-signup";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db, sqlite } from "@/lib/db";
import {
	events,
	articles,
	associations,
	businessCategories,
	businesses,
	categories,
	entityNews,
	feedItems,
	feedSources,
} from "@/lib/db/schema";
import { getEntityNames } from "@/lib/entity-utils";
import { GEMEENTEN, getGemeenten } from "@/lib/gemeenten";
import { cleanFeedText } from "@/lib/text-utils";
import { and, asc, desc, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import Image from "next/image";
import Link from "next/link";

export const dynamic = "force-dynamic";

// OG-cijfers worden uit dezelfde gecachte homepage-data gehaald, zodat de
// social-preview altijd het echte aantal toont en niet kan afwijken van de pagina.
export async function generateMetadata(): Promise<Metadata> {
	const { stats } = await getHomepageData();
	const bizCount = (stats?.totalBusinesses ?? 0).toLocaleString("nl-NL");
	return {
		title: "Bedrijvengids Kempen | Gratis overzicht van lokale ondernemers",
		description:
			"Gratis bedrijvengids voor de Kempen. Vind lokale bedrijven, diensten en producten in Eersel, Bergeijk, Reusel-De Mierden, Bladel en omgeving.",
		alternates: { canonical: "/" },
		openGraph: {
			title: "Ondernemen in de Kempen — Gratis bedrijvengids",
			description: `${bizCount} bedrijven in ${GEMEENTEN.length} gemeenten. Vind lokale ondernemers, beheer je profiel en vergroot je zichtbaarheid. Gratis, zonder advertenties.`,
			url: SITE_URL,
			type: "website",
			images: [
				{
					url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
					width: 1200,
					height: 630,
					alt: "Ondernemen in de Kempen — bruisend Kempisch dorpsplein bij zonsondergang",
				},
			],
		},
	};
}

// Cached homepage data — revalidates every hour to avoid 4+ DB queries per request
const getHomepageData = unstable_cache(
	async () => {
		// Main categories
		const mainCategories = db
			.select({ id: categories.id, slug: categories.slug, name: categories.name })
			.from(categories)
			.where(isNull(categories.parentId))
			.orderBy(categories.sortOrder, categories.name)
			.all();

		// Category business counts (fast: INNER JOIN avoids scanning 32K businesses per category)
		const catCountRows = sqlite
			.prepare(
				`SELECT bc.category_id as categoryId, COUNT(*) as cnt
				 FROM business_categories bc
				 INNER JOIN businesses b ON bc.business_id = b.id
				 WHERE b.status = 'active'
				 GROUP BY bc.category_id`,
			)
			.all() as { categoryId: number; cnt: number }[];
		const catCountMap = new Map(catCountRows.map((r) => [r.categoryId, r.cnt]));
		const catsWithCount = mainCategories.map((c) => ({
			...c,
			count: catCountMap.get(c.id) ?? 0,
		}));

		// Single aggregate query for stats (total businesses + total articles)
		const stats = sqlite
			.prepare(
				`SELECT
				(SELECT COUNT(*) FROM businesses WHERE status = 'active') as totalBusinesses,
				(SELECT COUNT(*) FROM articles) as totalArticles`,
			)
			.get() as { totalBusinesses: number; totalArticles: number } | undefined;

		// Latest 3 articles
		const latestArticles = db
			.select({
				slug: articles.slug,
				title: articles.title,
				excerpt: articles.excerpt,
				category: articles.category,
				content: articles.content,
				publishedAt: articles.publishedAt,
			})
			.from(articles)
			.where(sql`${articles.publishedAt} IS NOT NULL AND ${articles.publishedAt} <= unixepoch()`)
			.orderBy(desc(articles.publishedAt))
			.limit(3)
			.all();

		// Featured profiles: claimed businesses WITH gallery images (shown with thumbnails)
		const featuredBusinesses = db
			.select({
				id: businesses.id,
				slug: businesses.slug,
				name: businesses.name,
				shortDescription: businesses.shortDescription,
				city: businesses.city,
				logoUrl: businesses.logoUrl,
				imageUrls: businesses.imageUrls,
				claimedBy: businesses.claimedBy,
				selfRegistered: businesses.selfRegistered,
			})
			.from(businesses)
			.where(
				sql`${businesses.status} = 'active' AND ${businesses.claimedBy} IS NOT NULL AND ${businesses.imageUrls} IS NOT NULL AND ${businesses.imageUrls} != '[]' AND ${businesses.imageUrls} != ''`,
			)
			.orderBy(desc(businesses.updatedAt))
			.limit(4)
			.all();

		// Recent active: bedrijven met meest recente eigenaar-activiteit.
		// Activiteit = claim approved | self-registered | nieuws gepubliceerd | event gepubliceerd.
		// Dit is een betere proxy voor "actief" dan businesses.updated_at, omdat die laatste
		// ook door automatische processen (feed-sync, enrichment) wordt bijgewerkt.
		const recentBusinesses = sqlite
			.prepare(
				`WITH activity AS (
           SELECT entity_id AS biz_id, decided_at AS ts, 'geclaimd' AS reason
             FROM claims
             WHERE entity_type='business' AND status='approved'
               AND decided_at IS NOT NULL
               AND typeof(decided_at) = 'integer'
           UNION ALL
           SELECT id, created_at, 'aangemeld' FROM businesses WHERE self_registered=1
           UNION ALL
           SELECT entity_id, published_at, 'nieuws' FROM entity_news
             WHERE entity_type='business' AND status='published'
               AND published_at IS NOT NULL AND published_at <= unixepoch('now')
           UNION ALL
           SELECT entity_id, created_at, 'event' FROM events
             WHERE entity_type='business' AND status='published' AND created_at IS NOT NULL
         ),
         latest AS (
           SELECT biz_id, MAX(ts) AS ts FROM activity GROUP BY biz_id
         )
         SELECT b.id, b.slug, b.name, b.short_description AS shortDescription,
                b.city, b.logo_url AS logoUrl, b.claimed_by AS claimedBy,
                b.self_registered AS selfRegistered, l.ts AS lastActiveTs,
                (SELECT a.reason FROM activity a
                  WHERE a.biz_id = l.biz_id AND a.ts = l.ts
                  LIMIT 1) AS reason
         FROM latest l
         JOIN businesses b ON b.id = l.biz_id
         WHERE b.status='active'
         ORDER BY l.ts DESC
         LIMIT 6`,
			)
			.all() as Array<{
			id: number;
			slug: string;
			name: string;
			shortDescription: string | null;
			city: string | null;
			logoUrl: string | null;
			claimedBy: number | null;
			selfRegistered: number | null;
			lastActiveTs: number;
			reason: "geclaimd" | "aangemeld" | "nieuws" | "event";
		}>;

		const recentIds = recentBusinesses.map((b) => b.id);
		const recentCatRows =
			recentIds.length > 0
				? db
						.select({
							businessId: businessCategories.businessId,
							categoryName: categories.name,
						})
						.from(businessCategories)
						.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
						.where(
							sql`${businessCategories.businessId} IN (${sql.join(
								recentIds.map((id) => sql`${id}`),
								sql`, `,
							)})`,
						)
						.all()
				: [];
		const recentCatsByBiz = new Map<number, string[]>();
		for (const row of recentCatRows) {
			const existing = recentCatsByBiz.get(row.businessId) ?? [];
			existing.push(row.categoryName);
			recentCatsByBiz.set(row.businessId, existing);
		}

		const reasonLabels: Record<string, string> = {
			geclaimd: "Geclaimd",
			aangemeld: "Aangemeld",
			nieuws: "Nieuws geplaatst",
			event: "Evenement geplaatst",
		};
		const dateFmt = new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "short" });
		const recentCards = recentBusinesses.map((b) => {
			const dateStr = dateFmt.format(new Date(b.lastActiveTs * 1000));
			return {
				name: b.name,
				slug: b.slug,
				shortDescription: b.shortDescription ?? "",
				city: b.city ?? "",
				categories: recentCatsByBiz.get(b.id) ?? [],
				logoUrl: b.logoUrl ?? undefined,
				isClaimed: !!b.claimedBy || !!b.selfRegistered,
				activityLabel: `${reasonLabels[b.reason] ?? "Actief"} ${dateStr}`,
			};
		});

		// Get categories for featured businesses
		const featuredIds = featuredBusinesses.map((b) => b.id);
		const featuredCatRows =
			featuredIds.length > 0
				? db
						.select({
							businessId: businessCategories.businessId,
							categoryName: categories.name,
						})
						.from(businessCategories)
						.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
						.where(
							sql`${businessCategories.businessId} IN (${sql.join(
								featuredIds.map((id) => sql`${id}`),
								sql`, `,
							)})`,
						)
						.all()
				: [];
		const featuredCatsByBiz = new Map<number, string[]>();
		for (const row of featuredCatRows) {
			const existing = featuredCatsByBiz.get(row.businessId) ?? [];
			existing.push(row.categoryName);
			featuredCatsByBiz.set(row.businessId, existing);
		}
		const featuredCards = featuredBusinesses.map((b) => {
			let images: string[] = [];
			if (Array.isArray(b.imageUrls)) {
				images = b.imageUrls;
			} else if (typeof b.imageUrls === "string" && b.imageUrls) {
				try {
					const parsed = JSON.parse(b.imageUrls);
					if (Array.isArray(parsed)) images = parsed;
				} catch {
					// ignore
				}
			}
			const thumbnailUrl =
				images.length > 0 ? images[Math.floor(Math.random() * images.length)] : undefined;
			return {
				name: b.name,
				slug: b.slug,
				shortDescription: b.shortDescription ?? "",
				city: b.city ?? "",
				categories: featuredCatsByBiz.get(b.id) ?? [],
				logoUrl: b.logoUrl ?? undefined,
				isClaimed: !!b.claimedBy || !!b.selfRegistered,
				thumbnailUrl,
			};
		});

		// Upcoming events (3 nearest future events)
		const nowTs = Math.floor(Date.now() / 1000);
		const upcomingEvents = db
			.select()
			.from(events)
			.where(and(eq(events.status, "published"), sql`${events.startDate} >= ${nowTs}`))
			.orderBy(asc(events.startDate))
			.limit(3)
			.all();

		// Batch lookup event entity names (avoids N+1 queries)
		// Convert Map to plain object for JSON serialization in unstable_cache
		const eventEntityNameMapRaw = getEntityNames(
			upcomingEvents.map((e) => ({ entityType: e.entityType, entityId: e.entityId })),
		);
		const eventEntityNames: Record<string, string> = {};
		for (const [key, value] of eventEntityNameMapRaw) {
			eventEntityNames[key] = value;
		}

		// Gemeenten with business counts — single query instead of N+1
		const allGemeentenRaw = getGemeenten();
		const cityToGemeenteSlug = new Map<string, string>();
		for (const g of allGemeentenRaw) {
			for (const d of g.dorpen) {
				cityToGemeenteSlug.set(d.toLowerCase(), g.slug);
			}
		}
		const cityCountRows = db
			.select({
				city: sql<string>`LOWER(${businesses.city})`,
				count: sql<number>`COUNT(*)`,
			})
			.from(businesses)
			.where(sql`${businesses.status} = 'active' AND ${businesses.city} IS NOT NULL`)
			.groupBy(sql`LOWER(${businesses.city})`)
			.all();
		const gemeenteCountMap = new Map<string, number>();
		for (const row of cityCountRows) {
			const slug = cityToGemeenteSlug.get(row.city);
			if (slug) {
				gemeenteCountMap.set(slug, (gemeenteCountMap.get(slug) ?? 0) + row.count);
			}
		}
		const allGemeentenWithCounts = allGemeentenRaw
			.map((g) => ({
				slug: g.slug,
				name: g.name,
				country: g.country,
				count: gemeenteCountMap.get(g.slug) ?? 0,
			}))
			.filter((g) => g.count > 5)
			.sort((a, b) => b.count - a.count);
		const nlGemeentenWithCounts = allGemeentenWithCounts.filter((g) => g.country === "NL");
		const beGemeentenWithCounts = allGemeentenWithCounts.filter((g) => g.country === "BE");

		// Latest news (merged entity news + feed items, sorted, top 3)
		const newsNowTs = Math.floor(Date.now() / 1000);
		const newsMaxAge = newsNowTs - 90 * 24 * 60 * 60;

		const entityNewsItems = db
			.select({
				id: entityNews.id,
				title: entityNews.title,
				slug: entityNews.slug,
				content: entityNews.content,
				publishedAt: entityNews.publishedAt,
				entityType: entityNews.entityType,
				entityId: entityNews.entityId,
				isExternal: entityNews.isExternal,
				externalUrl: entityNews.externalUrl,
			})
			.from(entityNews)
			.where(
				and(
					isNotNull(entityNews.publishedAt),
					lte(entityNews.publishedAt, new Date()),
					inArray(entityNews.entityType, ["business", "association", "gemeente"]),
				),
			)
			.orderBy(desc(entityNews.publishedAt))
			.limit(10)
			.all();

		const feedNewsItems = db
			.select({
				id: feedItems.id,
				title: feedItems.title,
				description: feedItems.description,
				externalUrl: feedItems.externalUrl,
				publishedAt: feedItems.publishedAt,
				sourceName: feedSources.name,
			})
			.from(feedItems)
			.innerJoin(feedSources, eq(feedItems.feedSourceId, feedSources.id))
			.where(
				and(
					eq(feedItems.targetType, "news"),
					eq(feedItems.status, "approved"),
					sql`${feedItems.publishedAt} > ${newsMaxAge}`,
				),
			)
			.orderBy(desc(feedItems.publishedAt))
			.limit(10)
			.all();

		// Build dedup sets for homepage news merge
		const homeEntityTitles = new Set(entityNewsItems.map((n) => n.title.toLowerCase().trim()));
		const homeEntityUrls = new Set(
			entityNewsItems.filter((n) => n.externalUrl).map((n) => n.externalUrl as string),
		);

		const dedupedHomeFeedNews = feedNewsItems.filter((f) => {
			if (f.externalUrl && homeEntityUrls.has(f.externalUrl)) return false;
			if (homeEntityTitles.has(f.title.toLowerCase().trim())) return false;
			return true;
		});

		const latestNews = [
			...entityNewsItems.map((n) => ({
				id: n.id,
				title: n.title,
				slug: n.slug,
				excerpt: n.content.length > 150 ? `${n.content.slice(0, 150)}...` : n.content,
				publishedAt: n.publishedAt,
				isExternal: !!n.isExternal,
				externalUrl: n.externalUrl,
			})),
			...dedupedHomeFeedNews.map((f) => {
				const cleaned = cleanFeedText(f.description ?? "");
				return {
					id: f.id + 1_000_000,
					title: f.title,
					slug: null,
					excerpt: cleaned.length > 150 ? `${cleaned.slice(0, 150)}...` : cleaned,
					publishedAt: f.publishedAt,
					isExternal: true,
					externalUrl: f.externalUrl,
				};
			}),
		]
			.sort((a, b) => {
				const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
				const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
				return bTime - aTime;
			})
			.slice(0, 3);

		// Aangesloten ondernemersverenigingen voor het homepage-blok. Geclaimde en
		// logo-dragende verenigingen eerst; de rest is bereikbaar via de overzichtspagina.
		const associationCards = db
			.select({
				slug: associations.slug,
				name: associations.name,
				location: associations.location,
				logoUrl: associations.logoUrl,
			})
			.from(associations)
			.where(eq(associations.status, "active"))
			.orderBy(
				sql`${associations.claimedBy} IS NOT NULL DESC`,
				sql`(${associations.logoUrl} IS NOT NULL AND ${associations.logoUrl} != '') DESC`,
				asc(associations.sortOrder),
				asc(associations.name),
			)
			.limit(12)
			.all();
		const totalAssociations =
			(
				sqlite.prepare("SELECT COUNT(*) AS c FROM associations WHERE status='active'").get() as
					| { c: number }
					| undefined
			)?.c ?? 0;

		return {
			catsWithCount,
			stats: stats ?? { totalBusinesses: 0, totalArticles: 0 },
			latestArticles,
			recentCards,
			featuredCards,
			upcomingEvents,
			eventEntityNames,
			nlGemeentenWithCounts,
			beGemeentenWithCounts,
			latestNews,
			associationCards,
			totalAssociations,
		};
	},
	["homepage-data"],
	{ revalidate: 3600 },
);

export default async function HomePage() {
	await trackPageView("/");

	// Seasonal hero image rotation
	const month = new Date().getMonth(); // 0-11
	const seasonHero =
		month >= 2 && month <= 4
			? "/uploads/pages/homepage-hero-spring.webp"
			: month >= 5 && month <= 7
				? "/uploads/pages/homepage-hero-summer.webp"
				: month >= 8 && month <= 10
					? "/uploads/pages/homepage-hero-autumn.webp"
					: "/uploads/pages/homepage-hero-winter.webp";

	const {
		catsWithCount,
		stats,
		latestArticles,
		recentCards,
		featuredCards,
		upcomingEvents,
		eventEntityNames,
		nlGemeentenWithCounts,
		beGemeentenWithCounts,
		latestNews,
		associationCards,
		totalAssociations,
	} = await getHomepageData();

	const categoryLabels: Record<string, string> = {
		ondernemen: "Ondernemen",
		starten: "Starten",
		team: "Team & personeel",
		regio: "Regio & netwerk",
		financien: "Financien & belasting",
		juridisch: "Juridisch & regelgeving",
		marketing: "Marketing & zichtbaarheid",
		vastgoed: "Vastgoed & werkplek",
		subsidies: "Subsidies & financiering",
		digitaal: "Digitaal & technologie",
	};

	// JSON-LD voor Organization + WebSite staat sitewide in `src/app/layout.tsx`
	// (native <script>-tag, zichtbaar voor crawlers zonder JS-rendering).
	// Dupliceren op homepage zou conflicting `@id` opleveren — daarom hier weg.

	return (
		<>
			{/* Hero */}
			<section className="relative overflow-hidden bg-[#F5F0EB]">
				<Image
					src={seasonHero}
					alt=""
					fill
					className="object-cover opacity-20"
					aria-hidden="true"
					priority
					sizes="100vw"
				/>
				<div className="relative mx-auto max-w-7xl px-4 py-16 text-center sm:px-6 sm:py-24 lg:px-8">
					<h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
						Ondernemen in de Kempen
					</h1>
					<p className="mx-auto mt-4 max-w-2xl text-lg text-gray-600">
						De gratis bedrijvengids voor de Kempen. Vind lokale bedrijven en diensten — of zet je
						eigen bedrijf of vereniging gratis op de kaart.
					</p>

					{/* Trust-marker: link naar het transparantie-artikel over de Website
					    Specification-audit. Subtiel, domineert de hero niet. */}
					<div className="mt-6">
						<Link
							href="/kennisbank/onze-site-getoetst-website-specification"
							className="inline-flex items-center gap-2 rounded-full border border-[#0C7ABF]/20 bg-white/70 px-4 py-1.5 text-sm font-medium text-[#0C7ABF] shadow-sm backdrop-blur transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2"
						>
							<span aria-hidden="true">✓</span>
							Zelf getoetst op privacy, toegankelijkheid en kwaliteit — 9 van 10 thema&apos;s op
							orde
						</Link>
					</div>

					{/* Search bar */}
					<div className="mx-auto mt-8 max-w-xl">
						<InstantSearch />
					</div>

					{/* Activatie-haakjes voor ondernemers + verenigingen, direct in beeld */}
					<div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
						<Link href="/aanmelden" className="font-medium text-[#0C7ABF] hover:underline">
							Gratis je bedrijf aanmelden →
						</Link>
						<Link
							href="/ondernemersverenigingen"
							className="font-medium text-[#0C7ABF] hover:underline"
						>
							Voor ondernemersverenigingen →
						</Link>
					</div>
				</div>
			</section>

			{/* Stats */}
			<section className="border-b border-gray-200 bg-[#FDF8F3] py-12">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-5 md:gap-8">
						{[
							{ label: "Bedrijven", value: (stats?.totalBusinesses ?? 0).toLocaleString("nl-NL") },
							{ label: "Gemeenten", value: String(GEMEENTEN.length) },
							{ label: "Artikelen", value: String(stats?.totalArticles ?? 0) },
							{ label: "Gratis", value: "100%" },
							{ label: "Sinds", value: "2015" },
						].map((stat) => (
							<div key={stat.label} className="text-center">
								<p className="text-2xl font-bold text-gray-900 sm:text-3xl">{stat.value}</p>
								<p className="mt-1 text-sm text-gray-500">{stat.label}</p>
							</div>
						))}
					</div>
					<p className="mt-6 text-center text-sm text-gray-500">
						Van bakker tot belastingadviseur, van Eersel tot Turnhout
					</p>
				</div>
			</section>

			{/* Categories grid */}
			<section className="py-16">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<h2 className="text-2xl font-bold text-gray-900">Categorieen</h2>
					<p className="mt-2 text-sm text-gray-600">Blader door bedrijven per categorie</p>
					<div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
						{catsWithCount.map((category) => (
							<Link
								key={category.slug}
								href={`/categorie/${category.slug}`}
								className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4 text-sm font-medium text-gray-700 transition-all hover:border-gray-300 hover:shadow-sm"
							>
								<span>{category.name}</span>
								<span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
									{category.count}
								</span>
							</Link>
						))}
					</div>
				</div>
			</section>

			{/* Uitgelichte profielen */}
			{featuredCards.length > 0 && (
				<section className="border-t border-gray-200 bg-[#FDF8F3] py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<div className="flex items-center justify-between">
							<div>
								<h2 className="text-2xl font-bold text-gray-900">Uitgelichte profielen</h2>
								<p className="mt-1 text-sm text-gray-600">
									Ondernemers die hun profiel up-to-date houden
								</p>
							</div>
							<Link
								href="/voor-ondernemers"
								className="hidden text-sm font-medium text-[#0C7ABF] underline underline-offset-4 hover:text-[#0A6BA8] sm:block"
							>
								Ook opvallen?
							</Link>
						</div>
						<div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
							{featuredCards.map((business) => (
								<Link
									key={business.slug}
									href={`/bedrijvengids/${business.slug}`}
									className="group block overflow-hidden rounded-lg border border-gray-200 bg-white transition-all hover:border-gray-300 hover:shadow-md"
								>
									{business.thumbnailUrl && (
										<div className="relative aspect-[3/2] w-full overflow-hidden bg-gray-100">
											<Image
												src={business.thumbnailUrl}
												alt={`${business.name} — foto`}
												fill
												className="object-cover transition-transform duration-300 group-hover:scale-105"
												sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
											/>
										</div>
									)}
									<div className="p-4">
										<div className="flex items-center gap-1.5">
											<h3 className="truncate text-sm font-semibold text-gray-900 group-hover:text-[#0C7ABF]">
												{business.name}
											</h3>
											<span title="Geverifieerd">
												<svg
													className="h-3.5 w-3.5 shrink-0 text-emerald-600"
													viewBox="0 0 20 20"
													fill="currentColor"
													aria-hidden="true"
												>
													<path
														fillRule="evenodd"
														d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
														clipRule="evenodd"
													/>
												</svg>
											</span>
										</div>
										<p className="mt-0.5 text-xs text-gray-500">{business.city}</p>
										{business.shortDescription && (
											<p className="mt-1.5 line-clamp-2 text-xs text-gray-600">
												{business.shortDescription.length > 80
													? `${business.shortDescription.slice(0, 80)}...`
													: business.shortDescription}
											</p>
										)}
									</div>
								</Link>
							))}
						</div>
					</div>
				</section>
			)}

			{/* Ondernemersverenigingen — activatie-haakje voor besturen die komen kijken */}
			{associationCards.length > 0 && (
				<section className="border-t border-gray-200 py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<div className="flex items-center justify-between">
							<div>
								<h2 className="text-2xl font-bold text-gray-900">Ondernemersverenigingen</h2>
								<p className="mt-1 text-sm text-gray-600">
									{totalAssociations} verenigingen en netwerken in de Kempen — samen sterker
									zichtbaar
								</p>
							</div>
							<Link
								href="/ondernemersverenigingen"
								className="hidden text-sm font-medium text-[#0C7ABF] underline underline-offset-4 hover:text-[#0A6BA8] sm:block"
							>
								Alle verenigingen
							</Link>
						</div>
						<div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
							{associationCards.map((assoc) => (
								<Link
									key={assoc.slug}
									href={`/ondernemersverenigingen/${assoc.slug}`}
									className="group flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:shadow-sm"
								>
									{assoc.logoUrl ? (
										<div className="relative h-10 w-10 shrink-0 overflow-hidden rounded">
											<Image
												src={assoc.logoUrl}
												alt={`${assoc.name} logo`}
												fill
												className="object-contain"
												sizes="40px"
											/>
										</div>
									) : (
										<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-gray-100 text-sm font-semibold text-gray-500">
											{assoc.name.charAt(0)}
										</div>
									)}
									<div className="min-w-0">
										<p className="truncate text-sm font-semibold text-gray-900 group-hover:text-[#0C7ABF]">
											{assoc.name}
										</p>
										<p className="truncate text-xs text-gray-500">{assoc.location}</p>
									</div>
								</Link>
							))}
						</div>
						<div className="mt-6 text-center sm:hidden">
							<Link
								href="/ondernemersverenigingen"
								className="text-sm font-medium text-[#0C7ABF] underline underline-offset-4 hover:text-[#0A6BA8]"
							>
								Alle verenigingen bekijken
							</Link>
						</div>
					</div>
				</section>
			)}

			{/* Recent actief */}
			{recentCards.length > 0 && (
				<section className="border-t border-gray-200 py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<div className="flex items-center justify-between">
							<div>
								<h2 className="text-2xl font-bold text-gray-900">Recent actief</h2>
								<p className="mt-1 text-sm text-gray-600">
									Bedrijven met de meest recente eigenaar-activiteit
								</p>
							</div>
							<Link
								href="/bedrijvengids"
								className="hidden text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600 sm:block"
							>
								Alle bedrijven
							</Link>
						</div>
						<div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{recentCards.map((business) => (
								<BusinessCard key={business.slug} business={business} />
							))}
						</div>
						<div className="mt-6 text-center sm:hidden">
							<Link
								href="/bedrijvengids"
								className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Alle bedrijven bekijken
							</Link>
						</div>
					</div>
				</section>
			)}

			{/* Aankomende evenementen */}
			{upcomingEvents.length > 0 && (
				<section className="border-t border-gray-200 bg-gray-50 py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<div className="flex items-center justify-between">
							<div>
								<h2 className="text-2xl font-bold text-gray-900">Aankomende evenementen</h2>
								<p className="mt-1 text-sm text-gray-600">
									Bijeenkomsten en activiteiten in de regio
								</p>
							</div>
							<Link
								href="/evenementen"
								className="hidden text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600 sm:block"
							>
								Alle evenementen
							</Link>
						</div>
						<div className="mt-8 space-y-3">
							{upcomingEvents.map((event) => (
								<Link
									key={event.id}
									href={`/evenementen/${event.slug}`}
									className="flex gap-4 rounded-lg border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:shadow-sm"
								>
									<div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-gray-100 text-center">
										<span className="text-lg font-bold leading-none text-gray-900">
											{new Date(event.startDate).getDate()}
										</span>
										<span className="mt-0.5 text-xs uppercase text-gray-500">
											{new Date(event.startDate).toLocaleDateString("nl-NL", {
												month: "short",
											})}
										</span>
									</div>
									<div className="min-w-0 flex-1">
										<h3 className="font-semibold text-gray-900">{event.title}</h3>
										<p className="mt-1 text-sm text-gray-500">
											{eventEntityNames[`${event.entityType}:${event.entityId}`] ?? "Onbekend"}
											{event.location && <> | {event.location}</>}
										</p>
									</div>
								</Link>
							))}
						</div>
						<div className="mt-6 text-center sm:hidden">
							<Link
								href="/evenementen"
								className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Alle evenementen bekijken
							</Link>
						</div>
					</div>
				</section>
			)}

			{/* Gemeenten */}
			{(nlGemeentenWithCounts.length > 0 || beGemeentenWithCounts.length > 0) && (
				<section className="border-t border-gray-200 py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<h2 className="text-2xl font-bold text-gray-900">Gemeenten</h2>
						<p className="mt-1 text-sm text-gray-600">Bekijk bedrijven per gemeente</p>

						{nlGemeentenWithCounts.length > 0 && (
							<div className="mt-6">
								<h3 className="mb-2 text-sm font-semibold text-gray-500">Nederland</h3>
								<div className="flex flex-wrap gap-2">
									{nlGemeentenWithCounts.map((g) => (
										<Link
											key={g.slug}
											href={`/regio/${g.slug}`}
											className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 transition-all hover:border-gray-300 hover:shadow-sm"
										>
											{g.name}
											<span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">
												{g.count}
											</span>
										</Link>
									))}
								</div>
							</div>
						)}

						{beGemeentenWithCounts.length > 0 && (
							<div className="mt-4">
								<h3 className="mb-2 text-sm font-semibold text-gray-500">België</h3>
								<div className="flex flex-wrap gap-2">
									{beGemeentenWithCounts.map((g) => (
										<Link
											key={g.slug}
											href={`/regio/${g.slug}`}
											className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 transition-all hover:border-gray-300 hover:shadow-sm"
										>
											{g.name}
											<span className="rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-500">
												{g.count}
											</span>
										</Link>
									))}
								</div>
							</div>
						)}

						<div className="mt-4">
							<Link
								href="/de-kempen"
								className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Alle gemeenten bekijken
							</Link>
						</div>
					</div>
				</section>
			)}

			{/* Laatste nieuws */}
			{latestNews.length > 0 && (
				<section className="border-t border-gray-200 bg-gray-50 py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<div className="flex items-center justify-between">
							<div>
								<h2 className="text-2xl font-bold text-gray-900">Laatste nieuws</h2>
								<p className="mt-1 text-sm text-gray-600">Nieuws en updates uit de Kempen</p>
							</div>
							<Link
								href="/nieuws"
								className="hidden text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600 sm:block"
							>
								Alle nieuws
							</Link>
						</div>
						<div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
							{latestNews.map((item) => {
								const href =
									item.isExternal && item.externalUrl ? item.externalUrl : `/nieuws/${item.slug}`;
								const linkProps = item.isExternal
									? { target: "_blank" as const, rel: "noopener noreferrer" }
									: {};
								return (
									<Link
										key={item.id}
										href={href}
										{...linkProps}
										className="block rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
									>
										{item.publishedAt && (
											<time dateTime={String(item.publishedAt)} className="text-xs text-gray-400">
												{new Date(item.publishedAt).toLocaleDateString("nl-NL", {
													day: "numeric",
													month: "long",
													year: "numeric",
												})}
											</time>
										)}
										<h3 className="mt-1 text-sm font-semibold text-gray-900">{item.title}</h3>
										{item.excerpt && (
											<p className="mt-2 line-clamp-2 text-sm text-gray-600">{item.excerpt}</p>
										)}
									</Link>
								);
							})}
						</div>
						<div className="mt-6 text-center sm:hidden">
							<Link
								href="/nieuws"
								className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Alle nieuws bekijken
							</Link>
						</div>
					</div>
				</section>
			)}

			{/* Latest articles */}
			{latestArticles.length > 0 && (
				<section className="border-t border-gray-200 bg-gray-50 py-16">
					<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
						<div className="flex items-center justify-between">
							<div>
								<h2 className="text-2xl font-bold text-gray-900">Laatste artikelen</h2>
								<p className="mt-1 text-sm text-gray-600">Tips en informatie uit de Kennisbank</p>
							</div>
							<Link
								href="/kennisbank"
								className="hidden text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600 sm:block"
							>
								Alle artikelen
							</Link>
						</div>
						<div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
							{latestArticles.map((article) => {
								const readingTime = Math.max(
									1,
									Math.round(article.content.split(/\s+/).length / 200),
								);
								return (
									<Link
										key={article.slug}
										href={`/kennisbank/${article.slug}`}
										className="block rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
									>
										<div className="mb-2 flex items-center gap-2">
											<span className="inline-block rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
												{categoryLabels[article.category] ?? article.category}
											</span>
											<span className="text-xs text-gray-400">{readingTime} min leestijd</span>
										</div>
										<h3 className="text-sm font-semibold text-gray-900">{article.title}</h3>
										{article.excerpt && (
											<p className="mt-2 line-clamp-2 text-sm text-gray-600">{article.excerpt}</p>
										)}
									</Link>
								);
							})}
						</div>
						<div className="mt-6 text-center sm:hidden">
							<Link
								href="/kennisbank"
								className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Alle artikelen bekijken
							</Link>
						</div>
					</div>
				</section>
			)}

			{/* Newsletter CTA */}
			<section className="border-t border-gray-200 bg-[#FDF8F3] py-16">
				<div className="mx-auto max-w-xl px-4 text-center sm:px-6 lg:px-8">
					<h2 className="text-2xl font-bold text-gray-900">Op de hoogte blijven?</h2>
					<p className="mt-2 text-sm text-gray-600">
						Ontvang maandelijks tips, artikelen en nieuws voor ondernemers in de Kempen.
					</p>
					<div className="mt-6">
						<NewsletterSignup compact />
					</div>
					<p className="mt-3 text-xs text-gray-400">
						Gratis en afmelden kan altijd.{" "}
						<Link href="/privacy" className="underline underline-offset-4">
							Privacybeleid
						</Link>
					</p>
				</div>
			</section>

			{/* Waarom gratis — twijfel ontwapenen vlak voor de aanmeld-CTA */}
			<section className="border-t border-gray-200 py-16">
				<div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
					<h2 className="text-2xl font-bold text-gray-900">Waarom is dit gratis?</h2>
					<p className="mx-auto mt-4 max-w-2xl text-gray-600">
						Geen kosten, geen kleine lettertjes, en je gegevens worden nooit verkocht. De catch die
						je zoekt bestaat niet — niet omdat ik een heilige ben, maar omdat ik precies weet wat ík
						eruit haal: geen geld en geen data, maar reputatie, goodwill en relaties. Die verdien je
						alleen door mensen goed te behandelen. Mijn belang en het jouwe wijzen dezelfde kant op.
					</p>
					<Link
						href="/over-ons#waarom-gratis"
						className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-[#0A6BA8] hover:underline"
					>
						Lees het hele verhaal
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={2}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</Link>
				</div>
			</section>

			{/* CTA */}
			<section className="bg-[#FDF8F3] py-16">
				<div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
					<h2 className="text-2xl font-bold text-gray-900">Jouw bedrijf ook zichtbaar?</h2>
					<p className="mx-auto mt-4 max-w-xl text-sm text-gray-600">
						Meld je gratis aan en maak je bedrijf vindbaar voor ondernemers en consumenten in de
						Kempen.
					</p>
					<Link
						href="/aanmelden"
						className="mt-6 inline-block rounded-md bg-[#0C7ABF] px-8 py-3 text-sm font-medium text-white hover:bg-[#0A6BA8]"
					>
						Gratis aanmelden
					</Link>
				</div>
			</section>
		</>
	);
}
