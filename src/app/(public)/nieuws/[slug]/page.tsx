import AdminDeleteButton from "@/components/admin-delete-button";
import AIDisclosure from "@/components/ai-disclosure";
import ArticleContent from "@/components/article-content";
import VerifiedBusinessesSection from "@/components/verified-businesses-section";
import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL, hreflangAlternates } from "@/lib/constants";
import { db } from "@/lib/db";
import { associations, businesses, entityNews, gemeenten as gemeentenTable } from "@/lib/db/schema";
import { buildCityToGemeenteMap } from "@/lib/gemeenten";
import { buildOrganizationPublisher } from "@/lib/schemas";
import { and, eq, isNotNull, lte } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

function truncateDescription(text: string, maxLength = 160): string {
	if (text.length <= maxLength) return text;
	const truncated = text.slice(0, maxLength);
	const lastSpace = truncated.lastIndexOf(" ");
	return `${lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated}\u2026`;
}

interface PageProps {
	params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const item = db
		.select()
		.from(entityNews)
		.where(
			and(
				eq(entityNews.slug, slug),
				isNotNull(entityNews.publishedAt),
				lte(entityNews.publishedAt, new Date()),
			),
		)
		.get();

	if (!item) notFound();

	const description = truncateDescription(item.content);

	return {
		title: item.title,
		description,
		alternates: hreflangAlternates(`/nieuws/${slug}`),
		openGraph: {
			title: item.title,
			description,
			type: "article",
			url: `${SITE_URL}/nieuws/${slug}`,
			...(item.imageUrl
				? {
						images: [
							{
								url: item.imageUrl.startsWith("http")
									? item.imageUrl
									: `${SITE_URL}${item.imageUrl}`,
								alt: item.title,
							},
						],
					}
				: {}),
		},
	};
}

/** Regio-hub waar het nieuws-item naar terugverwijst (interne-link-equity naar
 * de ondernemer-kern — content-motor KANS 1/Golf 2). Voor een bedrijf leiden we
 * de gemeente af uit `city`; voor een gemeente-entity rechtstreeks. */
function resolveRegio(city: string | null | undefined): { slug: string; name: string } | null {
	if (!city) return null;
	const slug = buildCityToGemeenteMap().get(city.trim().toLowerCase());
	if (!slug) return null;
	const g = db
		.select({ name: gemeentenTable.name })
		.from(gemeentenTable)
		.where(eq(gemeentenTable.slug, slug))
		.get();
	return g ? { slug, name: g.name } : null;
}

function getEntityInfo(
	entityType: string,
	entityId: number,
): { name: string; link: string | null; regio: { slug: string; name: string } | null } {
	if (entityType === "business") {
		const b = db
			.select({ name: businesses.name, slug: businesses.slug, city: businesses.city })
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get();
		return {
			name: b?.name ?? "Onbekend bedrijf",
			link: b ? `/bedrijvengids/${b.slug}` : null,
			regio: resolveRegio(b?.city),
		};
	}
	if (entityType === "association") {
		const a = db
			.select({ name: associations.name, slug: associations.slug, location: associations.location })
			.from(associations)
			.where(eq(associations.id, entityId))
			.get();
		return {
			name: a?.name ?? "Onbekende vereniging",
			link: a ? `/ondernemersverenigingen#${a.slug}` : null,
			regio: resolveRegio(a?.location),
		};
	}
	if (entityType === "gemeente") {
		const g = db
			.select({ name: gemeentenTable.name, slug: gemeentenTable.slug })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.id, entityId))
			.get();
		return {
			name: g?.name ?? "Onbekende gemeente",
			link: g ? `/regio/${g.slug}` : null,
			regio: g ? { slug: g.slug, name: g.name } : null,
		};
	}
	return { name: "Onbekend", link: null, regio: null };
}

export default async function NieuwsDetailPage({ params }: PageProps) {
	const { slug } = await params;

	const item = db
		.select()
		.from(entityNews)
		.where(
			and(
				eq(entityNews.slug, slug),
				isNotNull(entityNews.publishedAt),
				lte(entityNews.publishedAt, new Date()),
			),
		)
		.get();

	if (!item) notFound();

	await trackPageView(`/nieuws/${slug}`);

	const entity = getEntityInfo(item.entityType, item.entityId);
	const publishedDate = item.publishedAt
		? new Date(item.publishedAt).toLocaleDateString("nl-NL", {
				day: "numeric",
				month: "long",
				year: "numeric",
			})
		: "";

	// NewsArticle JSON-LD — Google News & Apple News rely on this. Native
	// <script type="application/ld+json"> is required for SSR-visibility to
	// LLM crawlers (see feedback_jsonld_native_script.md). Don't switch to
	// next/script.
	const heroImage = item.imageUrl
		? item.imageUrl.startsWith("http")
			? item.imageUrl
			: `${SITE_URL}${item.imageUrl}`
		: undefined;
	const plainBody = item.content
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	const articleBody = plainBody.length > 500 ? `${plainBody.slice(0, 500)}…` : plainBody;
	const articleSchema = {
		"@context": "https://schema.org",
		"@type": "NewsArticle",
		headline: item.title,
		description: truncateDescription(item.content),
		...(item.publishedAt ? { datePublished: new Date(item.publishedAt).toISOString() } : {}),
		dateModified: new Date(item.updatedAt).toISOString(),
		author: {
			"@type": "Organization",
			name: entity.name,
			...(entity.link ? { url: `${SITE_URL}${entity.link}` } : {}),
		},
		publisher: buildOrganizationPublisher(),
		mainEntityOfPage: {
			"@type": "WebPage",
			"@id": `${SITE_URL}/nieuws/${item.slug}`,
		},
		...(heroImage ? { image: [heroImage] } : {}),
		articleBody,
		inLanguage: "nl-NL",
	};

	const breadcrumbSchema = buildBreadcrumbSchema([
		{ name: "Home", url: "/" },
		{ name: "Nieuws", url: "/nieuws" },
		{ name: item.title },
	]);

	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				id={`article-schema-${item.slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
			/>
			<script
				id={`breadcrumb-schema-${item.slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>

			{/* Breadcrumbs */}
			<nav aria-label="Breadcrumb" className="mb-6">
				<ol className="flex items-center gap-1.5 text-sm text-gray-400">
					<li>
						<Link href="/" className="hover:text-gray-600">
							Home
						</Link>
					</li>
					<li aria-hidden="true">/</li>
					<li>
						<Link href="/nieuws" className="hover:text-gray-600">
							Nieuws
						</Link>
					</li>
					<li aria-hidden="true">/</li>
					<li className="truncate text-gray-900">{item.title}</li>
				</ol>
			</nav>

			{item.imageUrl && (
				<div className="mb-8 overflow-hidden rounded-lg">
					<Image
						src={item.imageUrl}
						alt={item.title}
						width={1200}
						height={675}
						className="h-auto w-full"
						sizes="(max-width: 768px) 100vw, 768px"
						priority
					/>
				</div>
			)}

			<article>
				<header className="mb-8">
					<div className="flex items-center gap-3">
						<h1 className="text-3xl font-bold tracking-tight text-gray-900">{item.title}</h1>
						<AdminDeleteButton entityType="news" entityId={item.id} redirectTo="/nieuws" />
					</div>
					<div className="mt-3 flex items-center gap-3 text-sm text-gray-400">
						<time dateTime={item.publishedAt?.toISOString()}>{publishedDate}</time>
						<span aria-hidden="true">|</span>
						<span>
							Gepubliceerd door{" "}
							{entity.link ? (
								<Link
									href={entity.link}
									className="text-gray-600 underline underline-offset-4 hover:text-gray-900"
								>
									{entity.name}
								</Link>
							) : (
								<span className="text-gray-600">{entity.name}</span>
							)}
						</span>
					</div>
				</header>

				<ArticleContent content={item.content} />

				{item.externalUrl && (
					<div className="mt-10 rounded-xl border border-gray-200 bg-gradient-to-br from-[#FDF8F3] to-white p-8 text-center">
						<p className="mb-4 text-sm font-medium text-gray-500">Bekijk het zelf</p>
						<a
							href={item.externalUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition-all hover:bg-[#0A6BA8] hover:shadow-md"
						>
							{item.externalUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
							<svg
								className="h-5 w-5"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={2}
								stroke="currentColor"
								aria-hidden="true"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
								/>
							</svg>
						</a>
					</div>
				)}
			</article>

			{/* AI disclosure */}
			<AIDisclosure variant="news" />

			{/* Verified businesses */}
			<VerifiedBusinessesSection entityType={item.entityType} entityId={item.entityId} />

			{/* Regio-hub link — routeert de bewezen nieuws-autoriteit naar de
			    ondernemer-kern (/regio/[gemeente] → branche×gemeente). Golf 2. */}
			{entity.regio && (
				<div className="mt-10 rounded-xl border border-gray-200 bg-[#FDF8F3] p-6 text-center">
					<p className="text-sm text-gray-600">Op zoek naar meer ondernemers in deze regio?</p>
					<Link
						href={`/regio/${entity.regio.slug}`}
						className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#0A6BA8] hover:shadow-md"
					>
						Bekijk alle bedrijven in {entity.regio.name}
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={2}
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
							/>
						</svg>
					</Link>
				</div>
			)}

			<div className="mt-12 border-t border-gray-200 pt-6">
				<Link
					href="/nieuws"
					className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900"
				>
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
							d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
						/>
					</svg>
					Terug naar nieuws
				</Link>
			</div>
		</div>
	);
}
