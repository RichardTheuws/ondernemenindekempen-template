import BusinessMap from "@/components/business-map";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { GEMEENTEN, buildCityToGemeenteMap } from "@/lib/gemeenten";
import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";

const description =
	"Ontdek bedrijven per gemeente in de Kempen. Van Bladel tot Bergeijk, van Eersel tot Eindhoven.";

export const metadata: Metadata = {
	title: "Regio — Gemeenten in de Kempen",
	description,
	alternates: { canonical: "/regio" },
	openGraph: {
		title: "Regio — Gemeenten in de Kempen",
		description,
		url: `${SITE_URL}/regio`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
				width: 1200,
				height: 630,
				alt: "Gemeenten in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Regio — Gemeenten in de Kempen",
		description,
		images: [`${SITE_URL}/uploads/pages/og-homepage.webp`],
	},
};

export default async function RegioOverviewPage() {
	await trackPageView("/regio");
	const cityToGemeente = buildCityToGemeenteMap();

	// Get all active businesses with city data
	const allBusinesses = db
		.select({
			city: businesses.city,
			lat: businesses.lat,
			lng: businesses.lng,
			name: businesses.name,
			slug: businesses.slug,
		})
		.from(businesses)
		.where(eq(businesses.status, "active"))
		.all();

	// Count businesses per gemeente
	const gemeenteCountMap = new Map<string, number>();
	for (const biz of allBusinesses) {
		if (!biz.city) continue;
		const gSlug = cityToGemeente.get(biz.city.toLowerCase());
		if (gSlug) {
			gemeenteCountMap.set(gSlug, (gemeenteCountMap.get(gSlug) ?? 0) + 1);
		}
	}

	// Split into NL and BE
	const nlGemeenten = GEMEENTEN.filter((g) => g.country === "NL")
		.map((g) => ({ ...g, count: gemeenteCountMap.get(g.slug) ?? 0 }))
		.sort((a, b) => b.count - a.count);

	const beGemeenten = GEMEENTEN.filter((g) => g.country === "BE")
		.map((g) => ({ ...g, count: gemeenteCountMap.get(g.slug) ?? 0 }))
		.sort((a, b) => b.count - a.count);

	// Map markers for all businesses with coords
	const mapMarkers = allBusinesses
		.filter((b) => b.lat && b.lng)
		.map((b) => ({
			lat: b.lat as number,
			lng: b.lng as number,
			name: b.name,
			slug: b.slug,
			city: b.city ?? undefined,
		}));

	const totalCount = db
		.select({ count: sql<number>`COUNT(*)` })
		.from(businesses)
		.where(eq(businesses.status, "active"))
		.get();

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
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
					<li className="font-medium text-gray-900">Regio</li>
				</ol>
			</nav>

			{/* Header */}
			<div className="mb-10">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">Gemeenten in de Kempen</h1>
				<p className="mt-2 text-gray-600">
					De Kempen omvat gemeenten in Noord-Brabant en de Belgische Kempen. Ontdek{" "}
					{totalCount?.count ?? 0} bedrijven verspreid over{" "}
					{nlGemeenten.length + beGemeenten.length} gemeenten.
				</p>
			</div>

			{/* Map */}
			<section className="mb-12">
				<BusinessMap markers={mapMarkers} className="h-96" />
			</section>

			{/* Nederlandse gemeenten */}
			<section className="mb-12">
				<h2 className="mb-2 text-xl font-bold text-gray-900">Noord-Brabant</h2>
				<p className="mb-6 text-sm text-gray-500">Gemeenten in de Nederlandse Kempen</p>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{nlGemeenten.map((g) => (
						<Link
							key={g.slug}
							href={`/regio/${g.slug}`}
							className="rounded-lg border border-gray-200 bg-white p-5 transition-all hover:border-gray-300 hover:shadow-sm"
						>
							<div className="flex items-center justify-between">
								<h3 className="font-semibold text-gray-900">{g.name}</h3>
								<span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
									{g.count}
								</span>
							</div>
							<p className="mt-1 text-xs text-gray-500">{g.dorpen.join(", ")}</p>
						</Link>
					))}
				</div>
			</section>

			{/* Belgische gemeenten */}
			{beGemeenten.length > 0 && (
				<section className="mb-12">
					<h2 className="mb-2 text-xl font-bold text-gray-900">Belgische Kempen</h2>
					<p className="mb-6 text-sm text-gray-500">Gemeenten in de Antwerpse Kempen</p>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{beGemeenten.map((g) => (
							<Link
								key={g.slug}
								href={`/regio/${g.slug}`}
								className="rounded-lg border border-gray-200 bg-white p-5 transition-all hover:border-gray-300 hover:shadow-sm"
							>
								<div className="flex items-center justify-between">
									<h3 className="font-semibold text-gray-900">{g.name}</h3>
									<span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
										{g.count}
									</span>
								</div>
								<p className="mt-1 text-xs text-gray-500">{g.dorpen.join(", ")}</p>
							</Link>
						))}
					</div>
				</section>
			)}
		</div>
	);
}
