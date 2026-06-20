import AIDisclosure from "@/components/ai-disclosure";
import ArticleContent from "@/components/article-content";
import ShareButton from "@/components/share-button";
import VerifiedBusinessesSection from "@/components/verified-businesses-section";
import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL, hreflangAlternates } from "@/lib/constants";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { extractFaqsFromMarkdown } from "@/lib/faq-extractor";
import { buildKennisbankTitle } from "@/lib/kennisbank-title";
import { buildFAQPage, buildOrganizationPublisher } from "@/lib/schemas";
import { and, desc, eq, isNotNull, lte, ne } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface PageProps {
	params: Promise<{ slug: string }>;
}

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
	ai: "AI & automatisering",
	platform: "Platform handleiding",
};

function estimateReadingTime(content: string): number {
	const words = content.split(/\s+/).length;
	return Math.max(1, Math.round(words / 200));
}

function getArticle(slug: string) {
	return db
		.select()
		.from(articles)
		.where(
			and(
				eq(articles.slug, slug),
				isNotNull(articles.publishedAt),
				lte(articles.publishedAt, new Date()),
			),
		)
		.get();
}

function getRelatedArticles(
	category: (typeof articles.category.enumValues)[number],
	currentSlug: string,
) {
	return db
		.select({ slug: articles.slug, title: articles.title, category: articles.category })
		.from(articles)
		.where(
			and(
				eq(articles.category, category),
				ne(articles.slug, currentSlug),
				isNotNull(articles.publishedAt),
				lte(articles.publishedAt, new Date()),
			),
		)
		.orderBy(desc(articles.publishedAt))
		.limit(5)
		.all();
}

function getLatestArticles(currentSlug: string) {
	return db
		.select({ slug: articles.slug, title: articles.title, category: articles.category })
		.from(articles)
		.where(
			and(
				ne(articles.slug, currentSlug),
				isNotNull(articles.publishedAt),
				lte(articles.publishedAt, new Date()),
			),
		)
		.orderBy(desc(articles.publishedAt))
		.limit(5)
		.all();
}

export async function generateStaticParams() {
	return db
		.select({ slug: articles.slug })
		.from(articles)
		.all()
		.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const article = getArticle(slug);
	if (!article) return { title: "Artikel niet gevonden" };

	const description = article.metaDescription ?? article.excerpt ?? undefined;

	// Smart title: only let the root layout-template (" | Ondernemen in de Kempen")
	// append the brand-suffix when the DB-title is short enough that the total
	// stays under Google's ~60-char SERP cut-off. For longer titles we return
	// `{ absolute }` to skip the template and keep primary keywords visible.
	// Live-verified on prod 2026-05-18 / v1.50 — see `feedback_kennisbank_title_cap.md`.
	const title = buildKennisbankTitle(article.title) ?? "Artikel niet gevonden";

	return {
		title,
		description,
		alternates: hreflangAlternates(`/kennisbank/${slug}`),
		openGraph: {
			title: article.title,
			description,
			type: "article",
			url: `${SITE_URL}/kennisbank/${slug}`,
			...(article.featuredImage
				? {
						images: [
							{
								url: `${SITE_URL}${article.featuredImage}`,
								width: 1344,
								height: 768,
								alt: article.title,
							},
						],
					}
				: {}),
		},
	};
}

export default async function ArticlePage({ params }: PageProps) {
	const { slug } = await params;
	const article = getArticle(slug);

	if (!article || !article.publishedAt) {
		notFound();
	}

	await trackPageView(`/kennisbank/${slug}`, "article", article.id);

	const readingTime = estimateReadingTime(article.content);
	const publishDate = new Date(article.publishedAt).toLocaleDateString("nl-NL", {
		year: "numeric",
		month: "long",
		day: "numeric",
	});

	// Get related articles (same category first, then latest)
	const relatedArticles = getRelatedArticles(article.category, article.slug);
	if (relatedArticles.length < 3) {
		const latest = getLatestArticles(article.slug);
		const existingSlugs = new Set(relatedArticles.map((a) => a.slug));
		for (const a of latest) {
			if (!existingSlugs.has(a.slug) && relatedArticles.length < 5) {
				relatedArticles.push(a);
			}
		}
	}

	// Schema.org Article structured data
	const articleSchema = {
		"@context": "https://schema.org",
		"@type": "Article",
		headline: article.title,
		description: article.metaDescription ?? article.excerpt ?? undefined,
		author: {
			"@type": "Person",
			name: article.author,
			url: "https://theuws.com/strategie/wie-ik-ben/",
			sameAs: ["https://theuws.com", "https://www.linkedin.com/in/richardtheuws/"],
			jobTitle: "Ondernemer, spreker en strateeg",
		},
		publisher: buildOrganizationPublisher(),
		datePublished: article.publishedAt ? new Date(article.publishedAt).toISOString() : undefined,
		dateModified: article.updatedAt ? new Date(article.updatedAt).toISOString() : undefined,
		mainEntityOfPage: `${SITE_URL}/kennisbank/${article.slug}`,
		url: `${SITE_URL}/kennisbank/${article.slug}`,
		wordCount: article.content.split(/\s+/).length,
		...(article.featuredImage ? { image: `${SITE_URL}${article.featuredImage}` } : {}),
	};

	const breadcrumbSchema = buildBreadcrumbSchema([
		{ name: "Home", url: "/" },
		{ name: "Kennisbank", url: "/kennisbank" },
		{ name: article.title },
	]);

	// FAQPage JSON-LD — only emitted when the article body has ≥2 Q&A pairs
	// under a "Veelgestelde vragen" / "FAQ" / "Vragen en antwoorden" H2.
	// Google requires a minimum of 2 questions and the same Q&A must be
	// visible on the page (ArticleContent renders the source markdown 1:1).
	const faqs = extractFaqsFromMarkdown(article.content);
	const faqSchema =
		faqs.length >= 2 ? buildFAQPage(faqs.map((f) => ({ q: f.question, a: f.answer }))) : null;

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				id={`article-schema-${article.slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
			/>
			<script
				id={`breadcrumb-schema-${article.slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>
			{faqSchema && (
				<script
					id={`faq-schema-${article.slug}`}
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
				/>
			)}
			{/* Breadcrumb */}
			<nav aria-label="Breadcrumb" className="mb-8">
				<ol className="flex items-center gap-2 text-sm text-gray-500">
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
						<Link href="/kennisbank" className="hover:text-gray-700">
							Kennisbank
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
					<li className="font-medium text-gray-900">{article.title}</li>
				</ol>
			</nav>

			{article.featuredImage && (
				<div className="mb-8 overflow-hidden rounded-lg">
					<Image
						src={article.featuredImage}
						alt={article.title}
						width={1200}
						height={675}
						className="h-auto w-full"
						sizes="(max-width: 1280px) 100vw, 1280px"
						priority
					/>
				</div>
			)}

			<div className="lg:grid lg:grid-cols-3 lg:gap-12">
				{/* Main article content */}
				<article className="lg:col-span-2">
					{/* Header */}
					<header className="mb-8">
						<Link
							href={`/kennisbank?categorie=${article.category}`}
							className="inline-block rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600 hover:bg-gray-200"
						>
							{categoryLabels[article.category] ?? article.category}
						</Link>
						<div className="mt-3 flex items-center gap-3">
							<h1 className="text-3xl font-bold tracking-tight text-gray-900">{article.title}</h1>
							<ShareButton
								title={article.title}
								text={`${article.title} — lees meer op Ondernemen in de Kempen`}
								url={`https://www.ondernemenindekempen.nl/kennisbank/${article.slug}`}
								className="shrink-0"
							/>
						</div>
						<div className="mt-3 flex items-center gap-4 text-sm text-gray-500">
							<span>{article.author}</span>
							<span>{publishDate}</span>
							<span>{readingTime} min leestijd</span>
						</div>
					</header>

					{/* Content */}
					<ArticleContent content={article.content} />

					{/* AI disclosure */}
					<AIDisclosure variant="article" />

					{/* Author */}
					<div className="mt-12 flex items-center gap-4 rounded-lg border border-gray-200 bg-[#FDF8F3] p-6">
						<div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#0C7ABF] text-xl font-bold text-white">
							RT
						</div>
						<div>
							<p className="font-semibold text-gray-900">Richard Theuws</p>
							<p className="text-sm text-gray-600">
								Oprichter van Ondernemen in de Kempen. Ondernemer, spreker en strateeg uit Bladel.
							</p>
							<a
								href="https://theuws.com/strategie/wie-ik-ben/"
								className="mt-1 inline-block text-sm text-[#0C7ABF] hover:underline"
								target="_blank"
								rel="author noopener noreferrer"
							>
								Meer over Richard op theuws.com
							</a>
						</div>
					</div>

					{/* Verified businesses */}
					<VerifiedBusinessesSection
						articleCategory={article.category}
						articleTitle={article.title}
						articleExcerpt={article.excerpt}
						articleMetaDescription={article.metaDescription}
					/>

					{/* Back link */}
					<div className="mt-12 border-t border-gray-200 pt-6">
						<Link
							href="/kennisbank"
							className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							Terug naar Kennisbank
						</Link>
					</div>
				</article>

				{/* Sidebar */}
				{relatedArticles.length > 0 && (
					<aside className="mt-12 lg:mt-0">
						<div className="sticky top-24 rounded-lg border border-gray-200 bg-white p-6">
							<h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">
								Gerelateerde artikelen
							</h2>
							<ul className="mt-4 space-y-3">
								{relatedArticles.map((related) => (
									<li key={related.slug}>
										<Link href={`/kennisbank/${related.slug}`} className="group block">
											<span className="text-xs text-gray-400">
												{categoryLabels[related.category] ?? related.category}
											</span>
											<p className="text-sm font-medium text-gray-700 group-hover:text-gray-900">
												{related.title}
											</p>
										</Link>
									</li>
								))}
							</ul>
							<div className="mt-6 border-t border-gray-100 pt-4">
								<Link href="/kennisbank" className="text-sm text-gray-500 hover:text-gray-700">
									Alle artikelen bekijken
								</Link>
							</div>
						</div>
					</aside>
				)}
			</div>
		</div>
	);
}
