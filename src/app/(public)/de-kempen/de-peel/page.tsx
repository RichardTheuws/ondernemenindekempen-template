import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL } from "@/lib/constants";
import { GEMEENTEN } from "@/lib/gemeenten";
import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";

const PEEL_SLUGS = new Set(["someren", "asten", "deurne", "gemert-bakel", "laarbeek"]);

const description =
	"De Peel: ondernemen in Deurne, Asten, Someren, Gemert-Bakel en Laarbeek. Agrarische traditie, maakindustrie en groeiende zakelijke dienstverlening.";

export const metadata: Metadata = {
	title: "De Peel — Ondernemen in Oost-Brabant",
	description,
	alternates: { canonical: "/de-kempen/de-peel" },
	openGraph: {
		title: "De Peel — Ondernemen in Oost-Brabant",
		description,
		url: `${SITE_URL}/de-kempen/de-peel`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
				width: 1200,
				height: 630,
				alt: "De Peel — ondernemen in Oost-Brabant",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "De Peel — Ondernemen in Oost-Brabant",
		description,
		images: [`${SITE_URL}/uploads/pages/og-homepage.webp`],
	},
};

const peelGemeenten = GEMEENTEN.filter((g) => PEEL_SLUGS.has(g.slug));

const gemeenteHighlights: Record<string, string> = {
	deurne:
		"De grootste gemeente van De Peel met ruim 32.000 inwoners. Bekend om de Grote Peel en een divers economisch profiel van agri-food tot logistiek. Het Industriepark Deurne biedt ruimte voor groeiende bedrijven.",
	asten:
		"Gemeente met circa 17.000 inwoners, bekend om klokkengieterij Eijsbouts en een sterke maakindustrie. Asten-Heusden vormt een belangrijk bedrijvencluster voor de regio.",
	someren:
		"Actieve gemeente met een sterk MKB en een groeiend bedrijventerrein. Someren combineert landelijk wonen met goede verbindingen naar Eindhoven en Helmond via de N266.",
	"gemert-bakel":
		"Gemeente met ruim 30.000 inwoners en een rijke industriele traditie. Thuisbasis van onder andere het Commanderij College en diverse hightech toeleveranciers. Het bedrijventerrein De Wolfsveld is een belangrijke werklocatie.",
	laarbeek:
		"Gemeente bestaande uit Aarle-Rixtel, Beek en Donk, Lieshout en Mariahout. Bekend om Bavaria (brouwerij in Lieshout) en een actief MKB. Goede ligging tussen Eindhoven en Helmond.",
};

export default async function DePeelPage() {
	await trackPageView("/de-kempen/de-peel");
	const breadcrumbSchema = buildBreadcrumbSchema([
		{ name: "Home", url: "/" },
		{ name: "De Kempen", url: "/de-kempen" },
		{ name: "De Peel" },
	]);

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<Script
				id="breadcrumb-schema-de-peel"
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>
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
						<Link href="/de-kempen" className="hover:text-gray-700">
							De Kempen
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
					<li className="font-medium text-gray-900">De Peel</li>
				</ol>
			</nav>

			{/* Header */}
			<div className="mb-12">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">De Peel</h1>
				<p className="mt-4 max-w-3xl text-lg text-gray-600">
					De Peel is de streek ten oosten van Eindhoven en Helmond, vernoemd naar de uitgestrekte
					hoogveengebieden die het landschap eeuwenlang kenmerkten. Vandaag is De Peel een
					ondernemende regio met een sterke agrarische traditie, groeiende maakindustrie en
					toenemende zakelijke dienstverlening.
				</p>
			</div>

			{/* Kenmerken */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Economische kenmerken</h2>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{[
						{
							title: "Agri-food",
							text: "De Peel is een van de belangrijkste agrarische regio's van Nederland. Intensieve veehouderij, tuinbouw en voedselverwerking vormen de economische basis, met een groeiende focus op verduurzaming.",
						},
						{
							title: "Maakindustrie",
							text: "Van metaalbewerking tot machinebouw: De Peel kent een sterke maakindustrie die profiteert van de nabijheid van Brainport Eindhoven en de toeleveringsketens in de regio.",
						},
						{
							title: "Logistiek",
							text: "Strategische ligging aan de A67 en nabij de N279. De Peel is een logistieke hub voor transport tussen de Randstad, Brabant en het Ruhrgebied.",
						},
					].map((item) => (
						<div key={item.title} className="rounded-lg border border-gray-200 bg-white p-4">
							<h3 className="text-sm font-semibold text-gray-900">{item.title}</h3>
							<p className="mt-1 text-sm text-gray-600">{item.text}</p>
						</div>
					))}
				</div>
			</section>

			{/* Gemeente grid */}
			<section className="mb-12">
				<h2 className="mb-6 text-xl font-bold text-gray-900">
					Gemeenten in De Peel ({peelGemeenten.length})
				</h2>
				<div className="grid gap-4 sm:grid-cols-2">
					{peelGemeenten.map((g) => (
						<div key={g.slug} className="rounded-lg border border-gray-200 bg-white p-5">
							<div className="flex items-center justify-between">
								<Link
									href={`/regio/${g.slug}`}
									className="text-lg font-semibold text-gray-900 hover:text-gray-600"
								>
									{g.name}
								</Link>
								<span className="text-xs text-gray-400">{g.province}</span>
							</div>
							<p className="mt-1 text-xs text-gray-500">{g.dorpen.join(", ")}</p>
							{gemeenteHighlights[g.slug] && (
								<p className="mt-2 text-sm text-gray-600">{gemeenteHighlights[g.slug]}</p>
							)}
							<Link
								href={`/regio/${g.slug}`}
								className="mt-3 inline-block text-xs font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Bekijk bedrijven in {g.name}
							</Link>
						</div>
					))}
				</div>
			</section>

			{/* Cross-links */}
			<section className="mb-12 rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="text-lg font-bold text-gray-900">Aangrenzend: De Kempen</h2>
				<p className="mt-2 text-sm text-gray-600">
					Ten westen van De Peel ligt De Kempen — met gemeenten als Bladel, Eersel, Bergeijk en
					Valkenswaard. Samen met Brainport Eindhoven vormen deze regio&apos;s het economische hart
					van Zuidoost-Brabant.
				</p>
				<Link
					href="/de-kempen/nederlandse-kempen"
					className="mt-3 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					Bekijk De Nederlandse Kempen
				</Link>
			</section>

			{/* CTA */}
			<section className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
				<h2 className="text-xl font-bold text-gray-900">Ondernemer in De Peel?</h2>
				<p className="mx-auto mt-2 max-w-lg text-sm text-gray-600">
					Meld je bedrijf gratis aan en word zichtbaar voor alle ondernemers in de regio. Geen
					kosten, geen kleine lettertjes.
				</p>
				<div className="mt-6 flex flex-wrap justify-center gap-4">
					<Link
						href="/aanmelden"
						className="rounded-md bg-gray-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
					>
						Gratis aanmelden
					</Link>
					<Link
						href="/de-kempen/nederlandse-kempen"
						className="rounded-md border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Nederlandse Kempen
					</Link>
				</div>
			</section>
		</div>
	);
}
