import BusinessMap from "@/components/business-map";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { GEMEENTEN } from "@/lib/gemeenten";
import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const dynamic = "force-dynamic";

// Title gebruikt `absolute` zodat de layout-template "%s | Ondernemen in de Kempen"
// niet wordt aangeplakt — dat zou de tag naar ~92 chars duwen en de "wat is de kempen"-
// intent voorbij de SERP-truncatie schuiven. Brand staat al impliciet in de URL.
export const metadata: Metadata = {
	title: {
		absolute: "Wat is de Kempen? Regio in NL en België — 48 gemeenten",
	},
	description:
		"De Kempen is een grensregio in Noord-Brabant en België met 48 gemeenten. Lees over geografie, gemeenten en ondernemers in de gratis bedrijvengids.",
	alternates: { canonical: "/de-kempen" },
	openGraph: {
		title: "Wat is de Kempen? Regio in NL en België — 48 gemeenten",
		description:
			"De Kempen is een grensregio in Noord-Brabant en België met 48 gemeenten. Lees over geografie, gemeenten en ondernemers in de gratis bedrijvengids.",
		url: `${SITE_URL}/de-kempen`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/de-kempen-hero.webp`,
				width: 1200,
				height: 630,
				alt: "De Kempen — grensregio in Noord-Brabant en België",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Wat is de Kempen? Regio in NL en België — 48 gemeenten",
		description:
			"De Kempen is een grensregio in Noord-Brabant en België met 48 gemeenten. Lees over geografie, gemeenten en ondernemers in de gratis bedrijvengids.",
		images: [`${SITE_URL}/uploads/pages/de-kempen-hero.webp`],
	},
};

export default async function DeKempenPage() {
	await trackPageView("/de-kempen");
	// Get gemeente markers for the map
	const gemeenteMarkers = GEMEENTEN.map((g) => {
		// Use approximate center coordinates for each municipality
		const coords = GEMEENTE_COORDS[g.slug];
		if (!coords) return null;
		return {
			lat: coords[0],
			lng: coords[1],
			name: g.name,
			slug: `regio/${g.slug}`,
			city: g.province,
		};
	}).filter((m): m is NonNullable<typeof m> => m !== null);

	// Count active businesses (single COUNT query instead of fetching all rows)
	const businessCountResult = db
		.select({ count: sql<number>`COUNT(*)` })
		.from(businesses)
		.where(eq(businesses.status, "active"))
		.get();
	const totalBusinessCount = businessCountResult?.count ?? 0;

	const nlGemeenten = GEMEENTEN.filter((g) => g.country === "NL");
	const beGemeenten = GEMEENTEN.filter((g) => g.country === "BE");

	// Place-schema voor entity-disambiguation tegenover Wikipedia (rapport 05 §4.4)
	// containsPlace[] van alle 48 gemeenten verwijst naar /regio/[slug]#place
	// (zelfde @id-format als de AdministrativeArea op /regio/[gemeente])
	const containsPlace = GEMEENTEN.map((g) => ({
		"@type": "AdministrativeArea",
		"@id": `${SITE_URL}/regio/${g.slug}#place`,
		name: g.name,
	}));

	// Bounding box berekenen vanuit GEMEENTE_COORDS
	const allCoords = GEMEENTEN.map((g) => GEMEENTE_COORDS[g.slug]).filter(
		(c): c is [number, number] => Array.isArray(c),
	);
	const lats = allCoords.map((c) => c[0]);
	const lngs = allCoords.map((c) => c[1]);
	const minLat = Math.min(...lats);
	const maxLat = Math.max(...lats);
	const minLng = Math.min(...lngs);
	const maxLng = Math.max(...lngs);

	const placeSchema = {
		"@context": "https://schema.org",
		"@type": "Place",
		"@id": `${SITE_URL}/de-kempen#place`,
		name: "De Kempen",
		alternateName: ["Campine", "Kempische streek"],
		description:
			"De Kempen is een natuurlijke streek in het zuiden van Nederland (Noord-Brabant) en het noorden van België (provincie Antwerpen en Limburg). Een grensoverschrijdende ondernemersregio met maakindustrie, hightech, agri-food en toerisme.",
		containsPlace,
		geo: {
			"@type": "GeoShape",
			box: `${minLat} ${minLng} ${maxLat} ${maxLng}`,
		},
		sameAs: ["https://nl.wikipedia.org/wiki/Kempen_(streek)"],
		url: `${SITE_URL}/de-kempen`,
	};

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(placeSchema) }}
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
					<li className="font-medium text-gray-900">De Kempen</li>
				</ol>
			</nav>

			{/* Hero */}
			<div className="mb-12">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
					De Kempen — regio in Nederland en België
				</h1>
				<div className="mt-6 overflow-hidden rounded-lg">
					<Image
						src="/uploads/pages/de-kempen-hero.webp"
						alt="Panoramisch landschap van de Kempen met heidevelden en dorpsgezicht"
						width={1344}
						height={768}
						className="h-auto w-full"
						sizes="(max-width: 1280px) 100vw, 1280px"
						priority
					/>
				</div>
				<p className="mt-4 max-w-3xl text-lg text-gray-600">
					De Kempen is een grensoverschrijdende streek die loopt van Noord-Brabant (Nederland) tot
					de provincies Antwerpen en Limburg (België). De regio telt {nlGemeenten.length}{" "}
					Nederlandse en {beGemeenten.length} Belgische gemeenten — samen {GEMEENTEN.length} — en
					herbergt zo&apos;n {totalBusinessCount.toLocaleString("nl-NL")} bedrijven. Op deze pagina
					lees je wat de Kempen is, welke gemeenten erbij horen en hoe deze gratis bedrijvengids je
					helpt lokale ondernemers te vinden.
				</p>
			</div>

			{/* Map */}
			<section className="mb-12">
				<h2 className="mb-4 text-xl font-bold text-gray-900">De regio op de kaart</h2>
				<BusinessMap markers={gemeenteMarkers} className="h-96" />
				<p className="mt-2 text-xs text-gray-400">
					Klik op een marker om naar de gemeentepagina te gaan.
				</p>
			</section>

			{/* Intro content */}
			<div className="mb-12 grid gap-8 lg:grid-cols-2">
				<div className="space-y-4 text-gray-700">
					<h2 className="text-xl font-bold text-gray-900">Wat is de Kempen?</h2>
					<p>
						De Kempen (ook wel Campine in het Frans) is een natuurlijke streek die zich uitstrekt
						over de provincies Noord-Brabant in Nederland en Antwerpen en Limburg in België. Het
						gebied dankt zijn naam aan het Latijnse woord &quot;campinia&quot; (open vlakte) en
						wordt gekenmerkt door uitgestrekte bossen, heidevelden en zandgronden.
					</p>
					<p>
						Bestuurlijk is de Kempen verdeeld over twee landen, maar economisch en cultureel vormt
						het een samenhangende regio. Ondernemers aan beide zijden van de grens profiteren van
						korte lijnen, gedeelde mentaliteit en grensoverschrijdende samenwerkingsverbanden.
					</p>
					<p>
						De Nederlandse Kempen omvat gemeenten als Bladel, Eersel, Bergeijk, Reusel-De Mierden,
						Oirschot, Veldhoven en Valkenswaard — en grenst direct aan Eindhoven, het kloppend hart
						van de Brainport-regio. De Belgische Kempen strekt zich uit rond steden als Turnhout,
						Mol, Geel en Herentals.
					</p>
				</div>
				<div className="space-y-4 text-gray-700">
					<h2 className="text-xl font-bold text-gray-900">Feiten en cijfers</h2>
					<div className="grid grid-cols-2 gap-4">
						<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
							<p className="text-2xl font-bold text-gray-900">{nlGemeenten.length}</p>
							<p className="text-sm text-gray-500">NL gemeenten</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
							<p className="text-2xl font-bold text-gray-900">{beGemeenten.length}</p>
							<p className="text-sm text-gray-500">BE gemeenten</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
							<p className="text-2xl font-bold text-gray-900">
								{totalBusinessCount.toLocaleString("nl-NL")}+
							</p>
							<p className="text-sm text-gray-500">Geregistreerde bedrijven</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
							<p className="text-2xl font-bold text-gray-900">500k+</p>
							<p className="text-sm text-gray-500">Inwoners (NL Kempen)</p>
						</div>
					</div>
					<div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
						<h3 className="text-sm font-semibold text-gray-900">Sterke sectoren</h3>
						<ul className="mt-2 space-y-1 text-sm text-gray-600">
							<li>Hightech en maakindustrie (Brainport-ecosysteem)</li>
							<li>Toerisme en recreatie (5,9% werkgelegenheid)</li>
							<li>Agri-food en land- en tuinbouw</li>
							<li>Zakelijke dienstverlening</li>
							<li>Bouw, installatie en vastgoed</li>
							<li>Detailhandel en ambachten</li>
							<li>Logistiek en transport</li>
						</ul>
					</div>
				</div>
			</div>

			{/* History & Economy */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Van heideveld tot hightech</h2>
				<div className="overflow-hidden rounded-lg">
					<Image
						src="/uploads/pages/de-kempen-historie.webp"
						alt="De transformatie van de Kempen: van agrarisch verleden naar innovatieve toekomst"
						width={1344}
						height={768}
						className="h-auto w-full"
						sizes="(max-width: 1280px) 100vw, 1280px"
					/>
				</div>
				<p>
					Tot ver in de 20e eeuw was de Kempen overwegend agrarisch. De zandgronden werden bewerkt
					door kleine boeren, en de textielindustrie bood werkgelegenheid in plaatsen als Eindhoven
					en Tilburg. De komst van Philips in Eindhoven (1891) markeerde het begin van een
					industriele transformatie die de hele regio zou veranderen.
				</p>
				<p>
					Na het vertrek van de grote fabrieken in de jaren 80 en 90 maakte de regio een
					opmerkelijke transitie door. Waar vroeger de fabrieksschoorstenen het beeld bepaalden,
					groeide de Kempen uit tot onderdeel van het Brainport-ecosysteem — vandaag een van de
					meest innovatieve regio&apos;s van Europa. De hightech maakindustrie, met bedrijven als
					ASML, Philips, NXP en VDL, vormt de ruggengraat van de regionale economie.
				</p>
				<p>
					Tegelijkertijd bleef de Kempen trouw aan zijn roots. De agri-foodsector is nog altijd een
					belangrijke pijler, en het MKB — van installatiebedrijven tot accountantskantoren — vormt
					de ruggengraat van de lokale economie. Het is juist deze mix van hightech en praktische
					mentaliteit die de Kempen uniek maakt als ondernemersregio.
				</p>
			</section>

			{/* Infrastructure */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Bereikbaarheid en infrastructuur</h2>
				<p>De Kempen profiteert van een uitstekende ligging in het hart van de Euregio:</p>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{[
						{
							title: "Snelwegen",
							text: "A2 (Amsterdam-Maastricht), A67 (Antwerpen-Duisburg), N69 (Eindhoven-België) en de nieuwe Westparallel bij Veldhoven",
						},
						{
							title: "Eindhoven Airport",
							text: "Tweede luchthaven van Nederland, op 15-30 minuten rijden vanuit de meeste Kempische gemeenten",
						},
						{
							title: "Spoor",
							text: "Intercity-verbindingen via Eindhoven naar Randstad, Maastricht en België. Regionale verbindingen naar Weert en Tilburg",
						},
						{
							title: "Grensovergangen",
							text: "Meerdere grensovergangen naar België (Hapert, Luyksgestel, Bergeijk). Turnhout op 30 min, Antwerpen op 60 min",
						},
						{
							title: "Bedrijventerreinen",
							text: "Kempisch Bedrijvenpark (Bladel), De Sleutel (Eersel), De Run (Veldhoven), Hazendonk (Valkenswaard) en vele andere",
						},
						{
							title: "Digitale infrastructuur",
							text: "Uitstekende glasvezel- en 5G-dekking, mede dankzij nabijheid Brainport-regio",
						},
					].map((item) => (
						<div key={item.title} className="rounded-lg border border-gray-200 bg-white p-4">
							<h3 className="text-sm font-semibold text-gray-900">{item.title}</h3>
							<p className="mt-1 text-sm text-gray-600">{item.text}</p>
						</div>
					))}
				</div>
			</section>

			{/* Links to sub-pages */}
			<section className="mb-12">
				<h2 className="mb-6 text-xl font-bold text-gray-900">Ontdek de regio</h2>
				<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
					<Link
						href="/de-kempen/nederlandse-kempen"
						className="group rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
					>
						<h3 className="text-lg font-semibold text-gray-900 group-hover:text-gray-600">
							Nederlandse Kempen
						</h3>
						<p className="mt-2 text-sm text-gray-600">
							Noord-Brabant: {nlGemeenten.length} gemeenten, Brainport-connectie, economische
							kracht.
						</p>
						<span className="mt-4 inline-block text-sm font-medium text-gray-900 group-hover:text-gray-600">
							Lees meer
						</span>
					</Link>
					<Link
						href="/de-kempen/belgische-kempen"
						className="group rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
					>
						<h3 className="text-lg font-semibold text-gray-900 group-hover:text-gray-600">
							Belgische Kempen
						</h3>
						<p className="mt-2 text-sm text-gray-600">
							Antwerpse Kempen: grensoverschrijdend ondernemen, Turnhout, Mol, Geel.
						</p>
						<span className="mt-4 inline-block text-sm font-medium text-gray-900 group-hover:text-gray-600">
							Lees meer
						</span>
					</Link>
					<Link
						href="/de-kempen/de-peel"
						className="group rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
					>
						<h3 className="text-lg font-semibold text-gray-900 group-hover:text-gray-600">
							De Peel
						</h3>
						<p className="mt-2 text-sm text-gray-600">
							Oost-Brabant: Deurne, Asten, Someren, Gemert-Bakel en Laarbeek. Agri-food en
							maakindustrie.
						</p>
						<span className="mt-4 inline-block text-sm font-medium text-gray-900 group-hover:text-gray-600">
							Lees meer
						</span>
					</Link>
					<Link
						href="/regio"
						className="group rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm"
					>
						<h3 className="text-lg font-semibold text-gray-900 group-hover:text-gray-600">
							Alle gemeenten
						</h3>
						<p className="mt-2 text-sm text-gray-600">
							Bekijk bedrijven per gemeente. {nlGemeenten.length + beGemeenten.length} gemeenten in
							de regio.
						</p>
						<span className="mt-4 inline-block text-sm font-medium text-gray-900 group-hover:text-gray-600">
							Bekijk gemeenten
						</span>
					</Link>
				</div>
			</section>

			{/* CTA */}
			<section className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
				<h2 className="text-xl font-bold text-gray-900">Ondernemer in de Kempen?</h2>
				<p className="mx-auto mt-2 max-w-lg text-sm text-gray-600">
					Meld je bedrijf gratis aan bij Ondernemen in de Kempen en vergroot je zichtbaarheid in de
					regio. Het is gratis, zonder advertenties.
				</p>
				<div className="mt-6 flex justify-center gap-4">
					<Link
						href="/aanmelden"
						className="rounded-md bg-[#0C7ABF] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0A6BA8]"
					>
						Gratis aanmelden
					</Link>
					<Link
						href="/bedrijvengids"
						className="rounded-md border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Bekijk bedrijvengids
					</Link>
				</div>
			</section>
		</div>
	);
}

// Approximate center coordinates for each municipality
const GEMEENTE_COORDS: Record<string, [number, number]> = {
	// Nederlandse Kempen
	bladel: [51.3683, 5.2208],
	"reusel-de-mierden": [51.3805, 5.1579],
	eersel: [51.3575, 5.3181],
	bergeijk: [51.3192, 5.3583],
	oirschot: [51.4906, 5.2896],
	veldhoven: [51.4183, 5.4028],
	valkenswaard: [51.3508, 5.4597],
	waalre: [51.3878, 5.4432],
	eindhoven: [51.4416, 5.4697],
	hilvarenbeek: [51.4858, 5.1375],
	"son-en-breugel": [51.5097, 5.4993],
	nuenen: [51.4667, 5.5333],
	"heeze-leende": [51.364, 5.5587],
	cranendonck: [51.3042, 5.5889],
	best: [51.5, 5.3833],
	"baarle-nassau": [51.4472, 4.9308],
	// Belgische Kempen
	mol: [51.1919, 5.1166],
	"oud-turnhout": [51.3198, 4.9841],
	vosselaar: [51.3081, 4.8883],
	nijlen: [51.161, 4.6701],
	turnhout: [51.3225, 4.9447],
	geel: [51.1656, 4.9892],
	herentals: [51.1766, 4.8325],
	kasterlee: [51.2405, 4.9674],
	beerse: [51.3198, 4.853],
	arendonk: [51.3228, 5.0842],
	"baarle-hertog": [51.4386, 4.9283],
	balen: [51.1694, 5.1706],
	dessel: [51.2361, 5.1142],
	grobbendonk: [51.1925, 4.7353],
	herenthout: [51.1375, 4.7553],
	herselt: [51.0522, 4.8689],
	hoogstraten: [51.3969, 4.7642],
	hulshout: [51.0756, 4.7947],
	laakdal: [51.0778, 4.9778],
	lille: [51.2425, 4.8225],
	meerhout: [51.1322, 5.0892],
	merksplas: [51.3583, 4.8653],
	olen: [51.1453, 4.8594],
	ravels: [51.3661, 5.0508],
	retie: [51.2678, 5.0817],
	rijkevorsel: [51.3492, 4.7594],
	westerlo: [51.0878, 4.9119],
};
