import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL } from "@/lib/constants";
import { GEMEENTEN } from "@/lib/gemeenten";
import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";

export const metadata: Metadata = {
	title: "Nederlandse Kempen — Noord-Brabant",
	description:
		"De Nederlandse Kempen in Noord-Brabant: gemeenten, economie, Brainport-connectie en kansen voor ondernemers. Van Bladel tot Eindhoven.",
	alternates: { canonical: "/de-kempen/nederlandse-kempen" },
	openGraph: {
		title: "Nederlandse Kempen — Noord-Brabant",
		description:
			"De Nederlandse Kempen in Noord-Brabant: gemeenten, economie, Brainport-connectie en kansen voor ondernemers.",
		url: `${SITE_URL}/de-kempen/nederlandse-kempen`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
				width: 1200,
				height: 630,
				alt: "De Nederlandse Kempen — Noord-Brabant",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Nederlandse Kempen — Noord-Brabant",
		description:
			"De Nederlandse Kempen in Noord-Brabant: gemeenten, economie, Brainport-connectie en kansen voor ondernemers.",
		images: [`${SITE_URL}/uploads/pages/og-homepage.webp`],
	},
};

const PEEL_SLUGS = new Set(["someren", "asten", "deurne", "gemert-bakel", "laarbeek"]);
const nlGemeenten = GEMEENTEN.filter((g) => g.country === "NL" && !PEEL_SLUGS.has(g.slug));

const gemeenteHighlights: Record<string, string> = {
	eindhoven:
		"Vijfde stad van Nederland en hart van Brainport. Thuisbasis van ASML, Philips, NXP en honderden hightech bedrijven. De High Tech Campus wordt ook wel de 'slimste vierkante kilometer van Europa' genoemd.",
	veldhoven:
		"Thuisbasis van ASML, 's werelds grootste chipmachinefabrikant. Een dynamische gemeente met ruim 46.000 inwoners en een sterk ondernemersklimaat dat profiteert van de directe Brainport-connectie.",
	valkenswaard:
		"Een gezellige gemeente met meer dan 31.000 inwoners. Bekend om het jaarlijkse concours hippique en een divers aanbod aan detailhandel, horeca en dienstverlening.",
	bladel:
		"Hart van de Kempen met het Kempisch Bedrijvenpark als belangrijk regionaal bedrijventerrein. Ruim 20.000 inwoners verdeeld over Bladel, Hapert, Netersel, Hoogeloon en Casteren.",
	eersel:
		"Gemeente met een bruisend centrum en een historische Markt. Het bedrijventerrein De Sleutel biedt ruimte voor diverse ondernemingen. Omvat ook Duizel, Knegsel, Vessem, Steensel en Wintelre.",
	bergeijk:
		"Groene gemeente aan de Belgische grens met een sterk MKB. Bergeijk, Westerhoven, Riethoven en Luyksgestel bieden een aantrekkelijk vestigingsklimaat met relatief lage vastgoedprijzen.",
	"reusel-de-mierden":
		"Grensplaats met een actief ondernemersklimaat. Profiteert van de ligging aan de Belgische grens en trekt ondernemers die zowel op de Nederlandse als Belgische markt actief zijn.",
	oirschot:
		"Monumentale gemeente met rijke geschiedenis en een actieve lokale economie. De Heerlijkheid Oirschot trekt toeristen, wat kansen biedt voor horeca en detailhandel.",
	waalre:
		"Groene woongemeente tussen Eindhoven en Valkenswaard. Hoog voorzieningenniveau en een groot aandeel ZZP'ers en thuiswerkers dankzij de nabijheid van Eindhoven.",
	hilvarenbeek:
		"Landelijke gemeente bekend om het Beekse Bergen-complex (safaripark en recreatie). Toerisme en recreatie zijn belangrijke economische pijlers naast landbouw en MKB.",
	"son-en-breugel":
		"Nabij Eindhoven gelegen gemeente met sterke verbindingen naar de Brainport-regio. Het bedrijventerrein Ekkersrijt is een van de grootste van Zuidoost-Brabant.",
	nuenen:
		"Bekend als het dorp van Vincent van Gogh. Een aantrekkelijke gemeente voor wonen en ondernemen met goede verbindingen naar Eindhoven en Helmond.",
	"heeze-leende":
		"Landelijke gemeente tussen Eindhoven en Cranendonck met circa 16.000 inwoners. Bekend om Kasteel Heeze en uitgestrekte natuurgebieden. Een aantrekkelijk vestigingsklimaat voor ondernemers die rust en ruimte combineren met nabijheid van Brainport.",
	cranendonck:
		"Zuidelijkste gemeente van de Nederlandse Kempen met de kernen Budel, Maarheeze en Soerendonk. Industrieterrein Kranenmortel biedt ruimte voor bedrijvigheid, en de ligging aan de Belgische grens maakt grensoverschrijdend ondernemen toegankelijk.",
	best: "Dynamische gemeente met ruim 30.000 inwoners, direct ten westen van Eindhoven. Bedrijventerrein De Vleut en winkelcentrum Best bieden een sterke economische basis. Uitstekend verbonden via de A2 en A58.",
	"baarle-nassau":
		"Unieke grensgemeente die samen met het Belgische Baarle-Hertog de beroemde enclavegemeente vormt. Aantrekkelijk voor grensoverschrijdend ondernemen met een bijzonder fiscaal en bestuurlijk landschap.",
};

export default async function NederlandseKempenPage() {
	await trackPageView("/de-kempen/nederlandse-kempen");
	const breadcrumbSchema = buildBreadcrumbSchema([
		{ name: "Home", url: "/" },
		{ name: "De Kempen", url: "/de-kempen" },
		{ name: "Nederlandse Kempen" },
	]);

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<Script
				id="breadcrumb-schema-nl-kempen"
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
					<li className="font-medium text-gray-900">Nederlandse Kempen</li>
				</ol>
			</nav>

			{/* Header */}
			<div className="mb-12">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
					De Nederlandse Kempen
				</h1>
				<p className="mt-4 max-w-3xl text-lg text-gray-600">
					De Nederlandse Kempen omvat {nlGemeenten.length} gemeenten in het zuiden van
					Noord-Brabant. De regio combineert landelijk karakter met directe toegang tot het
					Brainport-ecosysteem — een van de meest innovatieve regio&apos;s van Europa.
				</p>
			</div>

			{/* Brainport section */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Brainport: de motor van de regio</h2>
				<p>
					De Brainport-regio rond Eindhoven is na de Randstad de grootste economische motor van
					Nederland. Met meer dan 50% van alle Nederlandse patentaanvragen, een R&D-intensiteit die
					tot de hoogste van Europa behoort, en een uniek ecosysteem van samenwerkende bedrijven,
					kennisinstellingen en overheden.
				</p>
				<p>Voor ondernemers in de Kempen betekent dit directe toegang tot:</p>
				<ul className="ml-4 list-inside list-disc space-y-1 text-gray-600">
					<li>Een netwerk van meer dan 7.000 hightech bedrijven</li>
					<li>Kennisinstellingen als TU/e, Fontys en TNO</li>
					<li>De High Tech Campus Eindhoven (&quot;slimste km2 van Europa&quot;)</li>
					<li>Strijp-S: creatieve en innovatieve hotspot</li>
					<li>Brainport Industries Campus in Eersel</li>
					<li>Internationaal talent via Eindhoven Airport en de expat-community</li>
				</ul>
				<p>
					De Brainport Industries Campus (BIC) in Eersel is een bijzonder voorbeeld van hoe de
					Kempen direct profiteert. Op dit innovatieve bedrijvenpark werken toeleveranciers in de
					hightech maakindustrie samen aan de nieuwste technologieen.
				</p>
			</section>

			{/* Economic characteristics */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">Economische kenmerken</h2>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{[
						{
							title: "Maakindustrie",
							text: "De Kempen heeft een sterke traditie in maakbedrijven. Van precision engineering tot metaalbewerking: de toeleveringsketen van de hightech industrie is diep geworteld in de regio.",
						},
						{
							title: "Agri-food",
							text: "Land- en tuinbouw blijven een belangrijke sector. De regio kent veel intensieve veehouderij, tuinbouw en voedselverwerking, met een groeiende focus op duurzaamheid en innovatie.",
						},
						{
							title: "Zakelijke dienstverlening",
							text: "Accountants, adviseurs, IT-bedrijven en consultants. De nabijheid van Eindhoven zorgt voor een grote markt aan zakelijke diensten.",
						},
						{
							title: "Bouw en installatie",
							text: "Een omvangrijke bouw- en installatiesector die profiteert van de continue groei en verduurzaming in de regio. Veel familiebedrijven met lange staat van dienst.",
						},
						{
							title: "Detailhandel en ambachten",
							text: "Levendige dorpscentra met een mix van lokale ondernemers. Eersel, Bladel en Valkenswaard hebben actieve winkelcentra met een regionaal verzorgingsgebied.",
						},
						{
							title: "Recreatie en toerisme",
							text: "De Kempen trekt recreanten met natuurgebieden, fietsroutes en attracties als Beekse Bergen. Dit biedt kansen voor horeca, verblijfsrecreatie en evenementen.",
						},
					].map((item) => (
						<div key={item.title} className="rounded-lg border border-gray-200 bg-white p-4">
							<h3 className="text-sm font-semibold text-gray-900">{item.title}</h3>
							<p className="mt-1 text-sm text-gray-600">{item.text}</p>
						</div>
					))}
				</div>
			</section>

			{/* Voordelen */}
			<section className="mb-12 space-y-4 text-gray-700">
				<h2 className="text-xl font-bold text-gray-900">
					Waarom ondernemen in de Nederlandse Kempen?
				</h2>
				<div className="rounded-lg border border-gray-200 bg-gray-50 p-6">
					<ul className="space-y-3 text-sm text-gray-700">
						<li className="flex gap-3">
							<span className="shrink-0 font-semibold text-gray-900">Betaalbaar</span>
							<span>
								Lagere vastgoedprijzen dan Eindhoven of de Randstad. Bedrijfsruimte is aanzienlijk
								goedkoper, zowel voor huur als koop.
							</span>
						</li>
						<li className="flex gap-3">
							<span className="shrink-0 font-semibold text-gray-900">Bereikbaar</span>
							<span>
								Uitstekende ontsluiting via A2, A67 en N69. Eindhoven Airport op korte afstand.
								België op 15 minuten.
							</span>
						</li>
						<li className="flex gap-3">
							<span className="shrink-0 font-semibold text-gray-900">Leefbaar</span>
							<span>
								Groene omgeving, ruimte, en een hoge kwaliteit van leven. Aantrekkelijk voor het
								werven en behouden van personeel.
							</span>
						</li>
						<li className="flex gap-3">
							<span className="shrink-0 font-semibold text-gray-900">Netwerk</span>
							<span>
								Hecht ondernemersnetwerk met actieve verenigingen in elke gemeente. Korte lijnen,
								persoonlijk contact.
							</span>
						</li>
						<li className="flex gap-3">
							<span className="shrink-0 font-semibold text-gray-900">Innovatie</span>
							<span>
								Directe toegang tot Brainport-ecosysteem, TU/e, en een netwerk van hightech
								toeleveranciers en kennisinstellingen.
							</span>
						</li>
					</ul>
				</div>
			</section>

			{/* Gemeente grid */}
			<section className="mb-12">
				<h2 className="mb-6 text-xl font-bold text-gray-900">Gemeenten in de Nederlandse Kempen</h2>
				<div className="grid gap-4 sm:grid-cols-2">
					{nlGemeenten.map((g) => (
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

			{/* De Peel cross-link */}
			<section className="mb-12 rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="text-lg font-bold text-gray-900">Aangrenzend: De Peel</h2>
				<p className="mt-2 text-sm text-gray-600">
					Ten oosten van de Kempen ligt De Peel — een eigen regio met gemeenten als Deurne, Asten,
					Someren, Gemert-Bakel en Laarbeek. Ook deze gemeenten zijn opgenomen in onze
					bedrijvengids.
				</p>
				<Link
					href="/de-kempen/de-peel"
					className="mt-3 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					Bekijk De Peel
				</Link>
			</section>

			{/* CTA */}
			<section className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
				<h2 className="text-xl font-bold text-gray-900">Ondernemer in Noord-Brabant?</h2>
				<p className="mx-auto mt-2 max-w-lg text-sm text-gray-600">
					Meld je bedrijf gratis aan en word zichtbaar voor alle ondernemers in de Kempen. Geen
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
						href="/de-kempen/belgische-kempen"
						className="rounded-md border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Belgische Kempen
					</Link>
					<Link
						href="/de-kempen/de-peel"
						className="rounded-md border border-gray-300 bg-white px-6 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						De Peel
					</Link>
				</div>
			</section>
		</div>
	);
}
