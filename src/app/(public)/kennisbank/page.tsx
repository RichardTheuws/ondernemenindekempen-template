import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Script from "next/script";

export const metadata: Metadata = {
	title: "Kennisbank",
	description:
		"Tips, artikelen en handige informatie voor ondernemers in de Kempen. Van starten tot groeien.",
	alternates: { canonical: "/kennisbank" },
	openGraph: {
		title: "Kennisbank — Ondernemen in de Kempen",
		description:
			"Tips, artikelen en handige informatie voor ondernemers in de Kempen. Van starten tot groeien.",
		url: `${SITE_URL}/kennisbank`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-kennisbank.webp`,
				width: 1200,
				height: 630,
				alt: "Kennisbank met artikelen en tips voor Kempische ondernemers",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Kennisbank — Ondernemen in de Kempen",
		description:
			"Tips, artikelen en handige informatie voor ondernemers in de Kempen. Van starten tot groeien.",
		images: [`${SITE_URL}/uploads/pages/og-kennisbank.webp`],
	},
};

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

interface PageProps {
	searchParams: Promise<{ categorie?: string }>;
}

export default async function KennisbankPage({ searchParams }: PageProps) {
	await trackPageView("/kennisbank");
	const { categorie } = await searchParams;

	const allArticles = db
		.select()
		.from(articles)
		.where(sql`${articles.publishedAt} IS NOT NULL AND ${articles.publishedAt} <= unixepoch()`)
		.orderBy(desc(articles.publishedAt))
		.all();

	// Get all unique categories for filter
	const allCategories = [...new Set(allArticles.map((a) => a.category))].sort();

	// Filter by category if specified
	const filteredArticles = categorie
		? allArticles.filter((a) => a.category === categorie)
		: allArticles;

	// Group by category
	const grouped = new Map<string, typeof filteredArticles>();
	for (const article of filteredArticles) {
		const existing = grouped.get(article.category) ?? [];
		existing.push(article);
		grouped.set(article.category, existing);
	}

	const itemListJsonLd = {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		name: "Kennisbank",
		description: "Tips, artikelen en handige informatie voor ondernemers in de Kempen.",
		url: `${SITE_URL}/kennisbank`,
		mainEntity: {
			"@type": "ItemList",
			numberOfItems: allArticles.length,
			itemListElement: allArticles.slice(0, 20).map((article, i) => ({
				"@type": "ListItem",
				position: i + 1,
				url: `${SITE_URL}/kennisbank/${article.slug}`,
				name: article.title,
			})),
		},
	};

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<Script
				id="kennisbank-schema"
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
			/>
			<div className="mb-8">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">Kennisbank</h1>
				<p className="mt-2 text-gray-600">
					Tips, artikelen en handige informatie voor ondernemers in de Kempen.
					{allArticles.length > 0 && (
						<span className="ml-1 text-gray-400">({allArticles.length} artikelen)</span>
					)}
				</p>
			</div>

			{/* Category filter */}
			{allCategories.length > 1 && (
				<div className="mb-8 flex flex-wrap gap-2">
					<Link
						href="/kennisbank"
						className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
							!categorie ? "bg-[#0C7ABF] text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"
						}`}
					>
						Alle
					</Link>
					{allCategories.map((cat) => (
						<Link
							key={cat}
							href={`/kennisbank?categorie=${cat}`}
							className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
								categorie === cat
									? "bg-[#0C7ABF] text-white"
									: "bg-gray-100 text-gray-600 hover:bg-gray-200"
							}`}
						>
							{categoryLabels[cat] ?? cat}
							<span className="ml-1 text-xs opacity-60">
								{allArticles.filter((a) => a.category === cat).length}
							</span>
						</Link>
					))}
				</div>
			)}

			{filteredArticles.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white px-6 py-16 text-center">
					<svg
						aria-hidden="true"
						className="mx-auto h-12 w-12 text-gray-300"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1}
						stroke="currentColor"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
						/>
					</svg>
					<h3 className="mt-4 text-sm font-semibold text-gray-900">Geen artikelen gevonden</h3>
					<p className="mt-1 text-sm text-gray-500">
						{categorie ? (
							<>
								Geen artikelen in deze categorie.{" "}
								<Link href="/kennisbank" className="underline underline-offset-4">
									Bekijk alle artikelen
								</Link>
							</>
						) : (
							"We werken aan artikelen en tips voor ondernemers."
						)}
					</p>
				</div>
			) : (
				<div className="space-y-12">
					{Array.from(grouped.entries()).map(([category, categoryArticles]) => (
						<section key={category}>
							<h2 className="mb-4 text-xl font-semibold text-gray-900">
								{categoryLabels[category] ?? category}
							</h2>
							<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
								{categoryArticles.map((article) => (
									<Link
										key={article.slug}
										href={`/kennisbank/${article.slug}`}
										className="block rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
									>
										{article.featuredImage && (
											<div className="mb-3 overflow-hidden rounded-md">
												<Image
													src={article.featuredImage}
													alt={article.title}
													width={600}
													height={338}
													className="h-40 w-full object-cover"
													sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
												/>
											</div>
										)}
										<div className="mb-2 flex items-center gap-2">
											<span className="inline-block rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
												{categoryLabels[article.category] ?? article.category}
											</span>
											<span className="text-xs text-gray-400">
												{estimateReadingTime(article.content)} min leestijd
											</span>
										</div>
										<h3 className="text-sm font-semibold text-gray-900">{article.title}</h3>
										{article.excerpt && (
											<p className="mt-2 line-clamp-3 text-sm text-gray-600">{article.excerpt}</p>
										)}
									</Link>
								))}
							</div>
						</section>
					))}
				</div>
			)}

			{/* Quick links section */}
			<section className="mt-16">
				<h2 className="mb-6 text-xl font-semibold text-gray-900">Handige links voor ondernemers</h2>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{usefulLinks.map((link) => (
						<a
							key={link.url}
							href={link.url}
							target="_blank"
							rel="noopener noreferrer"
							className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:shadow-sm"
						>
							<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-gray-100">
								<svg
									aria-hidden="true"
									className="h-4 w-4 text-gray-600"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1.5}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
									/>
								</svg>
							</div>
							<div>
								<h3 className="text-sm font-medium text-gray-900">{link.name}</h3>
								<p className="mt-0.5 text-xs text-gray-500">{link.description}</p>
							</div>
						</a>
					))}
				</div>
			</section>
		</div>
	);
}

const usefulLinks = [
	{
		name: "KVK (Kamer van Koophandel)",
		url: "https://www.kvk.nl",
		description: "Inschrijven, wijzigen en informatie over ondernemen",
	},
	{
		name: "Belastingdienst Ondernemers",
		url: "https://www.belastingdienst.nl/wps/wcm/connect/nl/ondernemers/ondernemers",
		description: "BTW, inkomstenbelasting en meer voor ondernemers",
	},
	{
		name: "RVO (Rijksdienst voor Ondernemend Nederland)",
		url: "https://www.rvo.nl",
		description: "Subsidies, financiering en regelgeving",
	},
	{
		name: "MKB-Nederland",
		url: "https://www.mkb.nl",
		description: "Belangenbehartiging voor het midden- en kleinbedrijf",
	},
	{
		name: "Ondernemersplein",
		url: "https://ondernemersplein.kvk.nl",
		description: "Starten, financieren, innoveren en internationaal ondernemen",
	},
	{
		name: "Provincie Noord-Brabant - Ondernemen",
		url: "https://www.brabant.nl/onderwerpen/economie",
		description: "Economische stimulering en regionale initiatieven",
	},
	{
		name: "Brainport Eindhoven",
		url: "https://brainporteindhoven.com",
		description: "Innovatie-ecosysteem in de regio Eindhoven",
	},
	{
		name: "BOM (Brabantse Ontwikkelings Maatschappij)",
		url: "https://www.bom.nl",
		description: "Investeringen en ondersteuning voor Brabantse bedrijven",
	},
	{
		name: "Qredits",
		url: "https://qredits.nl",
		description: "Microkredieten en coaching voor starters en kleine ondernemers",
	},
];
