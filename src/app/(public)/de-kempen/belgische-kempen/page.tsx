import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL } from "@/lib/constants";
import { GEMEENTEN } from "@/lib/gemeenten";
import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";

export const metadata: Metadata = {
	title: "Belgische Kempen — Antwerpse Kempen",
	description:
		"De Belgische Kempen: grensoverschrijdend ondernemen, Turnhout, Mol, Geel en kansen voor Nederlandse en Vlaamse ondernemers.",
	alternates: { canonical: "/de-kempen/belgische-kempen" },
	openGraph: {
		title: "Belgische Kempen — Antwerpse Kempen",
		description:
			"De Belgische Kempen: grensoverschrijdend ondernemen, Turnhout, Mol, Geel en kansen voor Nederlandse en Vlaamse ondernemers.",
		url: `${SITE_URL}/de-kempen/belgische-kempen`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
				width: 1200,
				height: 630,
				alt: "De Belgische Kempen — Antwerpse Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Belgische Kempen — Antwerpse Kempen",
		description:
			"De Belgische Kempen: grensoverschrijdend ondernemen, Turnhout, Mol, Geel en kansen voor Nederlandse en Vlaamse ondernemers.",
		images: [`${SITE_URL}/uploads/pages/og-homepage.webp`],
	},
};

const beGemeenten = GEMEENTEN.filter((g) => g.country === "BE");

const gemeenteHighlights: Record<string, string> = {
	turnhout:
		"Hoofdstad van de Antwerpse Kempen met circa 45.000 inwoners. Regionaal centrum voor detailhandel, onderwijs en cultuur. Thuisbasis van de grafische industrie en Cartamundi, de grootste speelkaartenproducent ter wereld.",
	mol: "Gemeente met ruim 37.000 inwoners, internationaal bekend door het SCK-CEN (kernenergie-onderzoek) en VITO (technologisch onderzoek). Een belangrijk centrum voor innovatie en kennisintensieve bedrijvigheid.",
	geel: "Stad met circa 41.000 inwoners en een sterke farmaceutische sector. Janssen Pharmaceutica (J&J) heeft hier een grote productielocatie. Daarnaast thuisbasis van Thomas More hogeschool.",
	herentals:
		"Industriestad aan het Albertkanaal met circa 28.000 inwoners. Strategische ligging voor logistiek en transport. Sterke aanwezigheid van maakindustrie en een groeiende dienstensector.",
	beerse:
		"Thuisbasis van het hoofdkantoor en onderzoekscentrum van Janssen Pharmaceutica. Een kleine gemeente met grote economische impact dankzij de farmaceutische industrie.",
	kasterlee:
		"Landelijke gemeente met een mix van toerisme, land- en tuinbouw en lokaal MKB. Populair bij grensoverschrijdende ondernemers vanwege de nabijheid van de Nederlandse grens.",
	"oud-turnhout":
		"Groene gemeente grenzend aan Turnhout met uitgestrekte natuurgebieden. Combineert landelijk wonen met directe toegang tot de voorzieningen en het ondernemersnetwerk van de regiohoofdstad.",
	vosselaar:
		"Compacte woongemeente direct naast Turnhout. Klein maar welvarend, met een actief verenigingsleven en goede verbindingen naar de regionale economische centra.",
	nijlen:
		"Gemeente met de kernen Nijlen, Kessel en Bevel. Gelegen tussen Lier en Herentals, met een mix van lokaal MKB, landbouw en een groeiende dienstensector.",
	arendonk:
		"Grensgemeente aan Nederland met een sterk industrieterrein en actief ondernemersklimaat. Bekend om de jaarlijkse Heilig Bloedprocessie en een diverse lokale economie.",
	"baarle-hertog":
		"Unieke Belgische enclavegemeente binnen Nederland, verweven met Baarle-Nassau. De bijzondere bestuurlijke situatie biedt unieke kansen voor grensoverschrijdend ondernemen.",
	balen:
		"Gemeente met circa 22.000 inwoners nabij Mol. Sterk in maakindustrie en toelevering, met het industrieterrein Balen-Wezel als belangrijke werkgever in de regio.",
	dessel:
		"Kleine maar strategisch gelegen gemeente tussen Mol en Retie. Thuisbasis van NIRAS (nucleair afvalbeheer) en diverse industriele bedrijven op het kanaal Dessel-Turnhout.",
	grobbendonk:
		"Gemeente bestaande uit Grobbendonk, Bouwel en Vorselaar. Centraal gelegen in de Kempen met goede verbindingen via de E313 naar Antwerpen en Hasselt.",
	herenthout:
		"Kleine, gezellige gemeente nabij Herentals. Bekend om het jaarlijkse Putteke Winter festival. Aantrekkelijk voor ondernemers die een betaalbare vestigingsplaats zoeken in de Kempen.",
	herselt:
		"Zuidelijkste gemeente van de Antwerpse Kempen, op de overgang naar het Hageland. Landelijk karakter met een groeiende woonfunctie en lokaal ondernemerschap in landbouw en dienstverlening.",
	hoogstraten:
		"Historische stad en grootste gemeente van de Kempen qua oppervlakte. Bekend om de Veiling Hoogstraten (aardbeien en groenten) en een bloeiende tuinbouwsector.",
	hulshout:
		"Compacte woongemeente tussen Aarschot en Herentals. Rustig en landelijk, met een klein maar actief bedrijfsleven gericht op lokale dienstverlening.",
	laakdal:
		"Gemeente bestaande uit Eindhout, Vorst, Veerle en Varendonk. Centraal in de Kempen gelegen met een gevarieerd bedrijfsleven van landbouw tot kleine industrie.",
	lille:
		"Landelijke gemeente ten zuiden van Turnhout. Bekend om de wekelijkse veemarkt en een actief agrarisch bedrijfsleven. Goede verbindingen naar Turnhout en Herentals.",
	meerhout:
		"Centraal gelegen gemeente in de Kempen met circa 10.000 inwoners. Mix van landbouw, lokale handel en dienstverlening. Strategisch kruispunt tussen Geel, Mol en Balen.",
	merksplas:
		"Bekend om de historische Kolonie van Merksplas (UNESCO-werelderfgoed). Landelijke gemeente met een actief verenigingsleven en groeiend lokaal ondernemerschap.",
	olen: "Industriegemeente aan het Albertkanaal. Thuisbasis van Umicore (materialen- en recyclagetechnologie). Strategische ligging voor logistiek en industrie.",
	ravels:
		"Grensgemeente met de dorpen Ravels, Weelde en Poppel. Aantrekkelijk voor grensoverschrijdend ondernemen, met een mix van recreatie, landbouw en lokaal MKB.",
	retie:
		"Landelijke gemeente tussen Turnhout en Mol. Bekend om natuurgebied De Liereman. Aantrekkelijk vestigingsklimaat voor ondernemers die ruimte en rust zoeken.",
	rijkevorsel:
		"Gemeente ten noorden van Turnhout met een sterke land- en tuinbouwsector. Strategisch gelegen aan de E34 richting Antwerpen.",
	westerlo:
		"Gemeente met circa 25.000 inwoners en het imposante Kasteel de Merode als blikvanger. Gevarieerde economie met industrie, handel en een groeiende dienstensector.",
};

export default async function BelgischeKempenPage() {
	await trackPageView("/de-kempen/belgische-kempen");
	const breadcrumbSchema = buildBreadcrumbSchema([
		{ name: "Home", url: "/" },
		{ name: "De Kempen", url: "/de-kempen" },
		{ name: "Belgische Kempen" },
	]);

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<Script
				id="breadcrumb-schema-be-kempen"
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
					<li className="font-medium text-gray-900">Belgische Kempen</li>
				</ol>
			</nav>

			{/* Header */}
			<div className="mb-12">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
					De Belgische Kempen
				</h1>
				<p className="mt-4 max-w-3xl text-lg text-gray-600">
					De Belgische Kempen, ook wel de Antwerpse Kempen genoemd, strekt zich uit over het
					noordoosten van de provincie Antwerpen en het noorden van Limburg. Met steden als
					Turnhout, Mol, Geel en Herentals vormt het een belangrijke economische regio direct aan de
					Nederlandse grens.
				</p>
			</div>

			{/* Intro */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">De Antwerpse Kempen</h2>
				<p>
					De Belgische Kempen is een uitgestrekt gebied dat ruwweg begrensd wordt door Antwerpen in
					het westen, de Nederlandse grens in het noorden, Limburg in het oosten en het Albertkanaal
					in het zuiden. Het landschap lijkt sterk op de Nederlandse Kempen: zandgronden, bossen en
					heidevelden wisselen af met dynamische kernen.
				</p>
				<p>
					Economisch is de regio veelzijdig. Turnhout fungeert als regionaal centrum met een breed
					aanbod aan detailhandel en dienstverlening. Mol is bekend om het nucleair
					onderzoekscentrum SCK-CEN. Geel herbergt Janssen Pharmaceutica (een dochter van Johnson &
					Johnson) en is een belangrijk centrum voor de farmaceutische industrie. Herentals is een
					groeiende industriestad aan het Albertkanaal.
				</p>
			</section>

			{/* Key cities */}
			<section className="mb-12">
				<h2 className="mb-6 text-xl font-bold text-gray-900">Belangrijke steden en gemeenten</h2>
				<div className="grid gap-4 sm:grid-cols-2">
					{[
						{
							name: "Turnhout",
							description:
								"Hoofdstad van de Antwerpse Kempen met circa 45.000 inwoners. Regionaal centrum voor detailhandel, onderwijs en cultuur. Thuisbasis van grafische industrie en Cartamundi (speelkaarten). Voka Kempen is gevestigd in Turnhout.",
						},
						{
							name: "Mol",
							description:
								"Gemeente met ruim 37.000 inwoners, internationaal bekend door het SCK-CEN (Studiecentrum voor Kernenergie) en VITO (Vlaamse Instelling voor Technologisch Onderzoek). Een belangrijk centrum voor onderzoek en innovatie.",
						},
						{
							name: "Geel",
							description:
								"Stad met circa 41.000 inwoners en een sterke farmaceutische sector. Janssen Pharmaceutica (J&J) heeft hier een grote productielocatie. Daarnaast is Geel bekend om Thomas More hogeschool en de historische gezinsverpleging.",
						},
						{
							name: "Herentals",
							description:
								"Industriestad aan het Albertkanaal met circa 28.000 inwoners. Strategische ligging voor logistiek en transport. Sterke aanwezigheid van maakindustrie en een groeiende dienstensector.",
						},
						{
							name: "Beerse",
							description:
								"Thuisbasis van het hoofdkantoor en onderzoekscentrum van Janssen Pharmaceutica. Een kleine gemeente met grote economische impact dankzij de farmaceutische industrie.",
						},
						{
							name: "Kasterlee & Retie",
							description:
								"Landelijke gemeenten met een mix van toerisme, land- en tuinbouw en lokaal MKB. Populair bij grensoverschrijdende ondernemers vanwege de nabijheid van de Nederlandse grens.",
						},
					].map((city) => (
						<div key={city.name} className="rounded-lg border border-gray-200 bg-white p-5">
							<h3 className="text-lg font-semibold text-gray-900">{city.name}</h3>
							<p className="mt-2 text-sm text-gray-600">{city.description}</p>
						</div>
					))}
				</div>
			</section>

			{/* Cross-border entrepreneurship */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Grensoverschrijdend ondernemen</h2>
				<p>
					De Nederlands-Belgische grens loopt dwars door de Kempen, maar voor ondernemers is dit
					eerder een kans dan een barriere. Veel bedrijven bedienen klanten aan beide zijden van de
					grens, en grensoverschrijdende samenwerking wordt actief gestimuleerd door overheden en
					organisaties.
				</p>

				<h3 className="pt-2 text-lg font-semibold text-gray-900">
					Verschillen om rekening mee te houden
				</h3>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{[
						{
							title: "Bestuurlijk",
							items: [
								"NL: gemeente, provincie, Rijk",
								"BE: gemeente, provincie, gewest (Vlaanderen), federaal",
								"Verschillende vergunningsprocedures en bestemmingsplannen",
							],
						},
						{
							title: "Fiscaal",
							items: [
								"NL BTW: 21% / 9% — BE BTW: 21% / 12% / 6%",
								"Verschillende vennootschapsbelasting tarieven",
								"Andere regels voor zelfstandigenaftrek en sociale zekerheid",
								"Dubbelbelastingverdrag NL-BE",
							],
						},
						{
							title: "Sociaal",
							items: [
								"Andere regels voor werkgeversbijdragen",
								"Verschillend ontslagrecht",
								"Andere pensioen- en verzekeringsstelsels",
								"Grensarbeiders vallen onder specifieke regelingen",
							],
						},
						{
							title: "Cultureel",
							items: [
								"Gedeelde Kempische mentaliteit en dialect",
								"Subtiele zakelijke omgangsvormen verschillen",
								"Vergelijkbare nuchterheid en directheid",
								"Gemeenschappelijke geschiedenis en tradities",
							],
						},
						{
							title: "Praktisch",
							items: [
								"Verschillende KvK/KBO-registratie",
								"Andere bankensystemen en betaalmethodes",
								"Verschillende telefoontarieven (EU-roaming is gratis)",
								"Andere openingstijden en feestdagen",
							],
						},
						{
							title: "Ondersteuning",
							items: [
								"Euregio Benelux Middengebied",
								"Voka Kempen (BE ondernemersorganisatie)",
								"UNIZO (Vlaamse ondernemersvereniging)",
								"Grensinfopunt voor grensarbeiders en -ondernemers",
							],
						},
					].map((item) => (
						<div key={item.title} className="rounded-lg border border-gray-200 bg-white p-4">
							<h4 className="text-sm font-semibold text-gray-900">{item.title}</h4>
							<ul className="mt-2 space-y-1 text-xs text-gray-600">
								{item.items.map((i) => (
									<li key={i}>{i}</li>
								))}
							</ul>
						</div>
					))}
				</div>
			</section>

			{/* Economic sectors */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Economische sectoren</h2>
				<p>
					De Belgische Kempen heeft een diverse economische basis met een aantal opvallende sterke
					sectoren:
				</p>
				<ul className="ml-4 list-inside list-disc space-y-2 text-gray-600">
					<li>
						<span className="font-medium text-gray-900">Farmacie en life sciences</span> — Janssen
						Pharmaceutica in Beerse en Geel, diverse biotech-bedrijven en onderzoekscentra maken de
						Kempen tot een farmaceutisch zwaartepunt.
					</li>
					<li>
						<span className="font-medium text-gray-900">Nucleair onderzoek</span> — SCK-CEN en VITO
						in Mol zijn internationaal gerenommeerde onderzoeksinstellingen die werkgelegenheid en
						spin-offs genereren.
					</li>
					<li>
						<span className="font-medium text-gray-900">Grafische industrie</span> — Turnhout heeft
						een lange traditie in drukwerk en verpakkingen. Cartamundi, de grootste
						speelkaartenproducent ter wereld, is hier gevestigd.
					</li>
					<li>
						<span className="font-medium text-gray-900">Logistiek</span> — Het Albertkanaal en de
						ligging nabij de havens van Antwerpen maken de regio aantrekkelijk voor transport en
						distributie.
					</li>
					<li>
						<span className="font-medium text-gray-900">Land- en tuinbouw</span> — De Vlaamse Kempen
						kent een sterke agrarische sector met focus op veehouderij, groenteteelt en sierteelt.
					</li>
				</ul>
			</section>

			{/* Gemeente grid */}
			<section className="mb-12">
				<h2 className="mb-6 text-xl font-bold text-gray-900">Gemeenten in de Belgische Kempen</h2>
				<div className="grid gap-4 sm:grid-cols-2">
					{beGemeenten.map((g) => (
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

			{/* Tips for cross-border */}
			<section className="mb-12">
				<h2 className="mb-4 text-xl font-bold text-gray-900">
					Tips voor grensoverschrijdend ondernemen
				</h2>
				<div className="rounded-lg border border-gray-200 bg-gray-50 p-6">
					<ol className="space-y-3 text-sm text-gray-700">
						<li>
							<span className="font-semibold text-gray-900">1. Informeer je goed</span>
							<p className="mt-0.5 text-gray-600">
								Raadpleeg het Grensinfopunt of een fiscaal adviseur met kennis van beide landen
								voordat je over de grens gaat ondernemen.
							</p>
						</li>
						<li>
							<span className="font-semibold text-gray-900">2. BTW-registratie</span>
							<p className="mt-0.5 text-gray-600">
								Bij levering van diensten of goederen in het andere land kan een BTW-registratie
								nodig zijn. De drempelbedragen en regels verschillen per land.
							</p>
						</li>
						<li>
							<span className="font-semibold text-gray-900">3. Netwerk lokaal</span>
							<p className="mt-0.5 text-gray-600">
								Sluit je aan bij lokale ondernemersverenigingen aan beide zijden van de grens. Voka
								Kempen en UNIZO zijn belangrijke netwerken in Vlaanderen.
							</p>
						</li>
						<li>
							<span className="font-semibold text-gray-900">4. Contracten en voorwaarden</span>
							<p className="mt-0.5 text-gray-600">
								Houd rekening met verschillend contractrecht. Laat algemene voorwaarden controleren
								door een jurist met kennis van het recht in beide landen.
							</p>
						</li>
						<li>
							<span className="font-semibold text-gray-900">5. Benut subsidies</span>
							<p className="mt-0.5 text-gray-600">
								Er zijn specifieke Europese subsidies (Interreg) voor grensoverschrijdende
								samenwerkingsprojecten. Informeer bij je provincie of de Euregio.
							</p>
						</li>
					</ol>
				</div>
			</section>

			{/* CTA */}
			<section className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
				<h2 className="text-xl font-bold text-gray-900">Belgisch bedrijf in de Kempen?</h2>
				<p className="mx-auto mt-2 max-w-lg text-sm text-gray-600">
					Ook Belgische ondernemers in de Kempen kunnen zich gratis aanmelden. Vergroot je
					zichtbaarheid aan beide zijden van de grens.
				</p>
				<div className="mt-6 flex justify-center gap-4">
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
