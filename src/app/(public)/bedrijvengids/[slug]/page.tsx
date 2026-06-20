import AdminDeleteButton from "@/components/admin-delete-button";
import BusinessCard from "@/components/business-card";
import BusinessLogo from "@/components/business-logo";
import BusinessMap from "@/components/business-map";
import ContactBusinessButton from "@/components/contact-business-button";
import MobileActionBar from "@/components/mobile-action-bar";
import ReportBusinessButton from "@/components/report-business-button";
import ShareButton from "@/components/share-button";
import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL, hreflangAlternates } from "@/lib/constants";
import { db, sqlite } from "@/lib/db";
import { businessCategories, businessTags, businesses, categories, tags } from "@/lib/db/schema";
import { buildCityToGemeenteMap, getCountryForCity, getGemeenteBySlug } from "@/lib/gemeenten";
import {
	buildBedrijfMetaDescription,
	buildBedrijfMetaTitle,
	buildLocalBusinessRich,
	pickPrimaryLabel,
} from "@/lib/schemas";
import { getBusinessMemberships } from "@/lib/verenigingen/queries";
import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

interface PageProps {
	params: Promise<{ slug: string }>;
}

function getBusiness(slug: string) {
	return db.select().from(businesses).where(eq(businesses.slug, slug)).get();
}

function getBusinessCategories(businessId: number) {
	return db
		.select({
			slug: categories.slug,
			name: categories.name,
		})
		.from(businessCategories)
		.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
		.where(eq(businessCategories.businessId, businessId))
		.all();
}

function getBusinessTags(businessId: number) {
	return db
		.select({
			slug: tags.slug,
			name: tags.name,
		})
		.from(businessTags)
		.innerJoin(tags, eq(businessTags.tagId, tags.id))
		.where(eq(businessTags.businessId, businessId))
		.all();
}

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const business = getBusiness(slug);

	if (!business || business.status !== "active") {
		notFound();
	}

	// Thin pages without meaningful content should not be indexed.
	// Strikter na Sprint B audit 2026-05-20: noindex tenzij minstens één
	// substantiële content-signal aanwezig is (longDesc >=500 chars OF logo OF website).
	// 20 van 28 GSC-flagged "duplicate without canonical" URLs hadden geen van die signals.
	const longDescLen = business.longDescription?.length ?? 0;
	const isThinPage = longDescLen < 500 && !business.logoUrl && !business.website;

	// Primary intent-label voor title/desc (E2-audit 2026-05-29). Een tag is
	// meestal het sterkste zoekintentie-signaal ("kapper", "stukadoor",
	// "tandarts") omdat onze 70 categorieen NACEBEL/SBI-koepels zijn die
	// generieker formuleren dan zoekers typen. Maar tags zijn free-text en
	// sommige zijn product-/merk-ruis ("L oreal") die onzin-titles oplevert
	// ("Kapperzzz — L oreal in Hapert", KANS 4-fix 2026-06-07). pickPrimaryLabel
	// kiest de eerste tag met functionele-branche-vorm, valt terug op categorie,
	// dan null.
	const tagRows = getBusinessTags(business.id);
	const categoryRows = getBusinessCategories(business.id);
	const primaryLabel = pickPrimaryLabel(
		tagRows.map((t) => t.name),
		categoryRows.map((c) => c.name),
	);

	const title = buildBedrijfMetaTitle({
		name: business.name,
		city: business.city,
		primaryLabel,
	});
	const description = buildBedrijfMetaDescription({
		name: business.name,
		shortDescription: business.shortDescription,
		city: business.city,
		phone: business.phone,
		primaryLabel,
	});

	// Pick the best available image: logo first, otherwise the first uploaded image.
	const ogImagePath =
		business.logoUrl ??
		(Array.isArray(business.imageUrls) && business.imageUrls.length > 0
			? business.imageUrls[0]
			: null);
	const ogImageAbsolute = ogImagePath
		? ogImagePath.startsWith("http")
			? ogImagePath
			: `${SITE_URL}${ogImagePath}`
		: null;

	return {
		// Absolute title: buildBedrijfMetaTitle voegt al " | Ondernemen in de Kempen"
		// toe; zonder absolute zou de layout-template ditzelfde suffix nogmaals
		// aanhechten — bug zichtbaar op /bedrijvengids/baold (E1-audit 2026-05-29).
		title: { absolute: title },
		description,
		alternates: hreflangAlternates(`/bedrijvengids/${slug}`),
		robots: isThinPage ? { index: false, follow: true } : { index: true, follow: true },
		openGraph: {
			title,
			description,
			type: "website",
			locale: "nl_NL",
			url: `${SITE_URL}/bedrijvengids/${slug}`,
			siteName: "Ondernemen in de Kempen",
			...(ogImageAbsolute
				? {
						images: [
							{
								url: ogImageAbsolute,
								alt: business.name,
							},
						],
					}
				: {}),
		},
		twitter: {
			card: ogImageAbsolute ? "summary_large_image" : "summary",
			title,
			description,
			...(ogImageAbsolute ? { images: [ogImageAbsolute] } : {}),
		},
	};
}

async function getProfileOwner(businessId: number): Promise<boolean> {
	try {
		const { validateProfileSession } = await import("@/lib/profile-auth");
		const user = await validateProfileSession();
		if (!user) return false;
		const claim = db
			.select({ id: businesses.id })
			.from(businesses)
			.where(sql`${businesses.id} = ${businessId} AND ${businesses.claimedBy} = ${user.id}`)
			.get();
		return !!claim;
	} catch {
		return false;
	}
}

export default async function BusinessDetailPage({ params }: PageProps) {
	const { slug } = await params;
	const business = getBusiness(slug);

	if (!business || business.status !== "active") {
		notFound();
	}

	const isVerified = !!business.claimedBy || !!business.selfRegistered;
	const isOwner = business.claimedBy ? await getProfileOwner(business.id) : false;

	await trackPageView(`/bedrijvengids/${slug}`, "business", business.id);

	// Get page view count for the last 30 days
	const viewCountRow = sqlite
		.prepare(
			"SELECT COUNT(*) as views FROM page_views WHERE entity_type = 'business' AND entity_id = ? AND created_at > unixepoch('now', '-30 days')",
		)
		.get(business.id) as { views: number } | undefined;
	const viewCount = viewCountRow?.views ?? 0;

	const businessCats = getBusinessCategories(business.id);
	const businessTagList = getBusinessTags(business.id);
	const memberships = getBusinessMemberships(business.id);
	const images = (business.imageUrls ?? []) as string[];

	const addressParts = [business.street, business.postalCode, business.city]
		.filter(Boolean)
		.join(", ");

	// Get similar businesses from the same categories, prioritizing verified ones
	const catSlugs = businessCats.map((c) => c.slug);
	const catIdRows =
		catSlugs.length > 0
			? db
					.select({ id: categories.id })
					.from(categories)
					.where(
						sql`${categories.slug} IN (${sql.join(
							catSlugs.map((s) => sql`${s}`),
							sql`, `,
						)})`,
					)
					.all()
			: [];
	const catIds = catIdRows.map((r) => r.id);

	const similarBusinessIds =
		catIds.length > 0
			? db
					.select({ id: businessCategories.businessId })
					.from(businessCategories)
					.where(
						sql`${businessCategories.categoryId} IN (${sql.join(
							catIds.map((id) => sql`${id}`),
							sql`, `,
						)}) AND ${businessCategories.businessId} != ${business.id}`,
					)
					.all()
					.map((r) => r.id)
			: [];

	// Deduplicate
	const uniqueSimilarIds = [...new Set(similarBusinessIds)];

	// Fetch all candidate similar businesses (up to a reasonable limit)
	const similarBusinessRows =
		uniqueSimilarIds.length > 0
			? db
					.select({
						id: businesses.id,
						slug: businesses.slug,
						name: businesses.name,
						shortDescription: businesses.shortDescription,
						city: businesses.city,
						logoUrl: businesses.logoUrl,
						claimedBy: businesses.claimedBy,
						selfRegistered: businesses.selfRegistered,
					})
					.from(businesses)
					.where(
						sql`${businesses.id} IN (${sql.join(
							uniqueSimilarIds.map((id) => sql`${id}`),
							sql`, `,
						)}) AND ${businesses.status} = 'active'`,
					)
					.limit(20)
					.all()
					.sort((a, b) => {
						// Verified businesses first
						const aVerified = a.claimedBy !== null || a.selfRegistered ? 1 : 0;
						const bVerified = b.claimedBy !== null || b.selfRegistered ? 1 : 0;
						if (bVerified !== aVerified) return bVerified - aVerified;
						// Then prefer businesses with a logo
						const aHasLogo = a.logoUrl ? 1 : 0;
						const bHasLogo = b.logoUrl ? 1 : 0;
						if (bHasLogo !== aHasLogo) return bHasLogo - aHasLogo;
						return a.name.localeCompare(b.name, "nl");
					})
					.slice(0, 3)
			: [];

	// Fetch categories for similar businesses
	const simBizIds = similarBusinessRows.map((b) => b.id);
	const simCatRows =
		simBizIds.length > 0
			? db
					.select({
						businessId: businessCategories.businessId,
						categoryName: categories.name,
					})
					.from(businessCategories)
					.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
					.where(
						sql`${businessCategories.businessId} IN (${sql.join(
							simBizIds.map((id) => sql`${id}`),
							sql`, `,
						)})`,
					)
					.all()
			: [];

	const simCatsByBiz = new Map<number, string[]>();
	for (const row of simCatRows) {
		const existing = simCatsByBiz.get(row.businessId) ?? [];
		existing.push(row.categoryName);
		simCatsByBiz.set(row.businessId, existing);
	}

	const similarCards = similarBusinessRows.map((b) => ({
		name: b.name,
		slug: b.slug,
		shortDescription: b.shortDescription ?? "",
		city: b.city ?? "",
		categories: simCatsByBiz.get(b.id) ?? [],
		logoUrl: b.logoUrl ?? undefined,
		isClaimed: !!b.claimedBy || !!b.selfRegistered,
	}));

	// Schema.org LocalBusiness structured data — full longDescription for
	// information density (drives LLM citation-rate), plus sameAs/knowsAbout/
	// category/areaServed pulled from related rows. `buildLocalBusinessRich`
	// also picks a more specific @type (Restaurant/Store/ProfessionalService/…)
	// based on the business' OIDK categories.
	const businessSchema = buildLocalBusinessRich(business, {
		addressCountry: getCountryForCity(business.city ?? ""),
		categories: businessCats.map((c) => c.name),
		categorySlugs: businessCats.map((c) => c.slug),
		tags: businessTagList.map((t) => t.name),
	});

	// Regio-hub van dit bedrijf (city → gemeente). Geeft het profiel een link
	// terug omhoog naar /regio/[gemeente] zodat profiel-crawl-budget equity naar
	// de regio-laag teruggeeft — content-motor Golf 2 / link-audit.
	const businessRegioSlug = business.city
		? buildCityToGemeenteMap().get(business.city.trim().toLowerCase())
		: undefined;
	const businessRegio = businessRegioSlug
		? (() => {
				const g = getGemeenteBySlug(businessRegioSlug);
				return g ? { slug: g.slug, name: g.name } : null;
			})()
		: null;

	// 4-level breadcrumb: Home → Bedrijvengids → Categorie → Bedrijf.
	// We use the first category as the canonical parent — businesses can have
	// multiple categories but breadcrumbs need a single path.
	const primaryCategory = businessCats[0];
	const breadcrumbItems: { name: string; url?: string }[] = [
		{ name: "Home", url: "/" },
		{ name: "Bedrijvengids", url: "/bedrijvengids" },
	];
	if (primaryCategory) {
		breadcrumbItems.push({ name: primaryCategory.name, url: `/categorie/${primaryCategory.slug}` });
	}
	breadcrumbItems.push({ name: business.name });
	const breadcrumbSchema = buildBreadcrumbSchema(breadcrumbItems);

	return (
		<div className="mx-auto max-w-5xl px-4 py-12 pb-20 sm:px-6 md:pb-0 lg:px-8">
			<script
				id={`business-schema-${business.slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(businessSchema) }}
			/>
			<script
				id={`breadcrumb-schema-${business.slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>
			{/* Owner banner */}
			{isOwner && (
				<div className="mb-6 flex items-center justify-between rounded-xl bg-[#0C7ABF] px-4 py-3 text-white">
					<span className="text-sm font-medium">Dit is je profiel</span>
					<Link
						href="/profiel/bewerken"
						className="inline-flex items-center gap-1.5 rounded-lg bg-white/20 px-4 py-2 text-sm font-medium text-white hover:bg-white/30"
					>
						<svg
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
							aria-hidden="true"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10"
							/>
						</svg>
						Bewerken
					</Link>
				</div>
			)}

			{/* Breadcrumb */}
			<nav aria-label="Breadcrumb" className="mb-8">
				<ol className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
					<li>
						<Link href="/" className="hover:text-gray-700">
							Home
						</Link>
					</li>
					<li>
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</li>
					<li>
						<Link href="/bedrijvengids" className="hover:text-gray-700">
							Bedrijvengids
						</Link>
					</li>
					{primaryCategory && (
						<>
							<li>
								<svg
									aria-hidden="true"
									className="h-4 w-4"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1.5}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M8.25 4.5l7.5 7.5-7.5 7.5"
									/>
								</svg>
							</li>
							<li>
								<Link href={`/categorie/${primaryCategory.slug}`} className="hover:text-gray-700">
									{primaryCategory.name}
								</Link>
							</li>
						</>
					)}
					<li>
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</li>
					<li className="font-medium text-gray-900">{business.name}</li>
				</ol>
			</nav>

			{/* Header */}
			<div className="mb-8 flex items-start gap-4 sm:gap-6">
				<div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 sm:h-20 sm:w-20">
					<BusinessLogo src={business.logoUrl} alt={`${business.name} logo`} />
				</div>
				<div className="min-w-0 flex-1">
					<div className="flex items-center gap-3">
						<h1 className="text-xl font-bold tracking-tight text-gray-900 sm:text-2xl lg:text-3xl">
							{business.name}
						</h1>
						<AdminDeleteButton
							entityType="business"
							entityId={business.id}
							redirectTo="/bedrijvengids"
						/>
					</div>
					<div className="mt-1.5 flex flex-wrap items-center gap-2">
						{isVerified ? (
							<span
								className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
								title="Geverifieerd profiel"
							>
								<svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
									<path
										fillRule="evenodd"
										d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4-4a.75.75 0 011.06-1.06l3.366 3.365 7.507-9.84a.75.75 0 011.05-.143z"
										clipRule="evenodd"
									/>
								</svg>
								Geverifieerd
							</span>
						) : (
							<span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-500">
								Basisprofiel
							</span>
						)}
						<ShareButton
							title={business.name}
							text={`${business.name} in ${business.city ?? "de Kempen"} — bekijk het profiel op Ondernemen in de Kempen`}
							url={`https://www.ondernemenindekempen.nl/bedrijvengids/${business.slug}`}
						/>
					</div>
					{business.shortDescription && (
						<p className="mt-2 text-lg text-gray-600">{business.shortDescription}</p>
					)}
				</div>
			</div>

			<div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
				{/* Main content */}
				<div className="lg:col-span-2">
					{/* Long description */}
					{business.longDescription && (
						<section className="mb-8">
							<h2 className="mb-4 text-lg font-semibold text-gray-900">Over dit bedrijf</h2>
							<div className="prose prose-gray max-w-none text-gray-700">
								<p className="whitespace-pre-line">{business.longDescription}</p>
							</div>
						</section>
					)}

					{/* Categories */}
					{businessCats.length > 0 && (
						<section className="mb-8">
							<h2 className="mb-3 text-lg font-semibold text-gray-900">Categorieen</h2>
							<div className="flex flex-wrap gap-2">
								{businessCats.map((cat) => (
									<Link
										key={cat.slug}
										href={`/categorie/${cat.slug}`}
										className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm text-gray-700 transition-colors hover:bg-gray-100"
									>
										{cat.name}
									</Link>
								))}
							</div>
						</section>
					)}

					{/* Tags */}
					{businessTagList.length > 0 && (
						<section className="mb-8">
							<h2 className="mb-3 text-lg font-semibold text-gray-900">
								Producten &amp; activiteiten
							</h2>
							<div className="flex flex-wrap gap-2">
								{businessTagList.map((tag) => (
									<span
										key={tag.slug}
										className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600"
									>
										{tag.name}
									</span>
								))}
							</div>
						</section>
					)}

					{/* Lidmaatschappen (ledengraaf) */}
					{memberships.length > 0 && (
						<section className="mb-8">
							<h2 className="mb-3 text-lg font-semibold text-gray-900">Lid van</h2>
							<div className="flex flex-wrap gap-2">
								{memberships.map((m) => (
									<Link
										key={m.associationId}
										href={`/ondernemersverenigingen/${m.associationSlug}`}
										className="inline-flex items-center gap-1.5 rounded-full border border-[#0C7ABF]/30 bg-[#E0F2FE] px-3 py-1 text-sm text-[#0A6BA8] transition-colors hover:bg-[#cfeafb]"
									>
										{m.associationName}
										{m.status === "self_declared" && (
											<span className="text-xs text-[#0A6BA8]/60">· niet bevestigd</span>
										)}
									</Link>
								))}
							</div>
						</section>
					)}

					{/* Image gallery */}
					{images.length > 0 && (
						<section className="mb-8">
							<h2 className="mb-3 text-lg font-semibold text-gray-900">Afbeeldingen</h2>
							<div className="space-y-3">
								{/* First image full-width */}
								<div className="overflow-hidden rounded-lg border border-gray-200">
									<Image
										src={images[0]}
										alt={business.name}
										width={800}
										height={400}
										className="h-40 w-full object-cover sm:h-48 lg:h-64"
									/>
								</div>
								{/* Remaining images in grid */}
								{images.length > 1 && (
									<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
										{images.slice(1).map((url) => (
											<div key={url} className="overflow-hidden rounded-lg border border-gray-200">
												<Image
													src={url}
													alt={business.name}
													width={400}
													height={300}
													className="h-32 w-full object-cover sm:h-48"
												/>
											</div>
										))}
									</div>
								)}
							</div>
						</section>
					)}

					{/* Map */}
					<section>
						<h2 className="mb-3 text-lg font-semibold text-gray-900">Locatie</h2>
						<BusinessMap
							markers={
								business.lat && business.lng
									? [
											{
												lat: business.lat,
												lng: business.lng,
												name: business.name,
												slug: business.slug,
												city: business.city ?? undefined,
											},
										]
									: []
							}
							className="h-64"
						/>
						{addressParts && (
							<p className="mt-2 text-sm text-gray-500">
								<a
									href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressParts)}`}
									target="_blank"
									rel="noopener noreferrer"
									className="text-sm text-gray-700 hover:text-[#0C7ABF] hover:underline"
								>
									{addressParts}
								</a>
							</p>
						)}
					</section>
				</div>

				{/* Sidebar - Contact info */}
				<aside className="order-first lg:order-last lg:col-span-1">
					<div className="sticky top-24 rounded-lg border border-gray-200 bg-white p-6">
						<h2 className="mb-4 text-lg font-semibold text-gray-900">Contactgegevens</h2>
						<dl className="space-y-4">
							{/* Address */}
							{addressParts && (
								<div className="flex gap-3">
									<dt>
										<svg
											aria-hidden="true"
											className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
											/>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
											/>
										</svg>
										<span className="sr-only">Adres</span>
									</dt>
									<dd>
										<a
											href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressParts)}`}
											target="_blank"
											rel="noopener noreferrer"
											className="text-sm text-gray-700 hover:text-[#0C7ABF] hover:underline"
										>
											{addressParts}
										</a>
									</dd>
								</div>
							)}

							{/* Regio-hub link */}
							{businessRegio && (
								<div className="flex gap-3">
									<dt>
										<svg
											aria-hidden="true"
											className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0a8.949 8.949 0 004.951-1.488A3.987 3.987 0 0013 16h-2a3.987 3.987 0 00-3.951 3.512A8.949 8.949 0 0012 21z"
											/>
										</svg>
										<span className="sr-only">Regio</span>
									</dt>
									<dd>
										<Link
											href={`/regio/${businessRegio.slug}`}
											className="text-sm text-gray-700 hover:text-[#0C7ABF] hover:underline"
										>
											Alle ondernemers in {businessRegio.name}
										</Link>
									</dd>
								</div>
							)}

							{/* Phone */}
							{business.phone && (
								<div className="flex gap-3">
									<dt>
										<svg
											aria-hidden="true"
											className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
											/>
										</svg>
										<span className="sr-only">Telefoon</span>
									</dt>
									<dd>
										<a
											href={`tel:${business.phone}`}
											className="text-sm text-gray-700 hover:text-gray-900"
										>
											{business.phone}
										</a>
									</dd>
								</div>
							)}

							{/* Email */}
							{business.email && (
								<div className="flex gap-3">
									<dt>
										<svg
											aria-hidden="true"
											className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
											/>
										</svg>
										<span className="sr-only">E-mail</span>
									</dt>
									<dd>
										<a
											href={`mailto:${business.email}`}
											className="text-sm text-gray-700 hover:text-gray-900"
										>
											{business.email}
										</a>
									</dd>
								</div>
							)}

							{/* Website */}
							{business.website && (
								<div className="flex gap-3">
									<dt>
										<svg
											aria-hidden="true"
											className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
											/>
										</svg>
										<span className="sr-only">Website</span>
									</dt>
									<dd>
										<a
											href={
												business.website.startsWith("http")
													? business.website
													: `https://${business.website}`
											}
											target="_blank"
											rel="noopener noreferrer"
											className="text-sm text-gray-700 hover:text-gray-900"
										>
											{business.website.replace(/^https?:\/\//, "")}
										</a>
									</dd>
								</div>
							)}

							{/* Contact person */}
							{business.contactPerson && (
								<div className="flex gap-3">
									<dt>
										<svg
											aria-hidden="true"
											className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
											/>
										</svg>
										<span className="sr-only">Contactpersoon</span>
									</dt>
									<dd className="text-sm text-gray-700">{business.contactPerson}</dd>
								</div>
							)}
						</dl>

						{/* KvK */}
						{business.kvk && (
							<div className="mt-6 border-t border-gray-200 pt-4">
								<h3 className="mb-2 text-sm font-medium text-gray-500">Registratie</h3>
								<dl className="space-y-1.5">
									<div className="flex justify-between text-sm">
										<dt className="text-gray-500">KvK-nummer</dt>
										<dd className="font-mono text-gray-700">{business.kvk}</dd>
									</div>
								</dl>
							</div>
						)}

						{/* View count — moved out of above-the-fold to lift specificity of opening content */}
						{viewCount > 0 && (
							<p className="mt-6 border-t border-gray-200 pt-4 text-xs text-gray-400">
								{viewCount} keer bekeken in de afgelopen 30 dagen
							</p>
						)}

						{/* Claim CTA for unclaimed businesses */}
						{!isVerified && (
							<div className="mt-6 rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-center">
								<p className="text-sm font-medium text-gray-700">Is dit je bedrijf?</p>
								<p className="mt-1 text-xs text-gray-500">
									Werk je gegevens bij — gratis en vrijblijvend.
								</p>
								<Link
									href={`/profiel-claimen?bedrijf=${business.slug}`}
									className="mt-3 inline-block rounded-md bg-[#0C7ABF] px-4 py-2 text-xs font-medium text-white hover:bg-[#0A6BA8]"
								>
									Profiel beheren
								</Link>
							</div>
						)}

						{/* Contact button for claimed businesses (not shown to owner) */}
						{business.claimedBy && !isOwner && (
							<div className="mt-4">
								<ContactBusinessButton
									businessName={business.name}
									claimedByUserId={business.claimedBy}
									businessSlug={business.slug}
								/>
							</div>
						)}
					</div>
				</aside>
			</div>

			{/* Claim CTA for unclaimed businesses */}
			{!isVerified && (
				<section className="mt-12 rounded-lg border border-gray-200 bg-gray-50 px-6 py-8">
					<h2 className="text-lg font-semibold text-gray-900">Is dit je bedrijf?</h2>
					<p className="mt-2 text-sm text-gray-600">
						Neem je profiel in beheer om je gegevens bij te werken, nieuws te delen en je
						zichtbaarheid te vergroten. Gratis, zonder advertenties.
					</p>
					<Link
						href={`/profiel-claimen?bedrijf=${business.slug}`}
						className="mt-4 inline-block rounded-md bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0A6BA8]"
					>
						Profiel in beheer nemen
					</Link>
				</section>
			)}

			{/* Rectificatie / bezwaar sectie */}
			<section className="mt-8 rounded-lg border border-gray-200 bg-white px-6 py-6">
				<h2 className="text-base font-semibold text-gray-900">Klopt iets niet?</h2>
				<p className="mt-2 text-sm text-gray-600">
					Je kunt je gegevens laten aanpassen of bezwaar maken tegen vermelding. Verzoeken worden
					handmatig door de beheerder verwerkt.
				</p>
				<div className="mt-3">
					<ReportBusinessButton
						entityType="business"
						entityId={business.id}
						entityName={business.name}
					/>
				</div>
			</section>

			{/* Similar businesses */}
			{similarCards.length > 0 && (
				<section className="mt-12 border-t border-gray-200 pt-8">
					<h2 className="mb-6 text-lg font-semibold text-gray-900">Vergelijkbare bedrijven</h2>
					<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
						{similarCards.map((b) => (
							<BusinessCard key={b.slug} business={b} />
						))}
					</div>
				</section>
			)}

			{/* Sticky mobile action bar */}
			<MobileActionBar
				phone={business.phone}
				email={business.email}
				website={business.website}
				address={addressParts || null}
			/>
		</div>
	);
}
