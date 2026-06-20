import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { ORG_ID, PERSON_RICHARD_ID, aboutPageSchema, personSchema } from "@/lib/schemas";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Over ons — Ons verhaal",
	description:
		"Het verhaal achter Ondernemen in de Kempen: van een groots B2B-evenement in 2015 tot de gratis bedrijvengids die vandaag zelfstandig wordt beheerd door Theuws Consulting.",
	alternates: { canonical: "/over-ons" },
	openGraph: {
		title: "Over ons — Ondernemen in de Kempen",
		description:
			"Het verhaal achter Ondernemen in de Kempen: van een groots B2B-evenement in 2015 tot de gratis bedrijvengids die vandaag zelfstandig wordt beheerd door Theuws Consulting.",
		url: `${SITE_URL}/over-ons`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-over-ons.webp`,
				width: 1200,
				height: 630,
				alt: "Het verhaal van Ondernemen in de Kempen — van beurs tot bedrijvengids",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Over ons — Ondernemen in de Kempen",
		description:
			"Het verhaal achter Ondernemen in de Kempen: van een groots B2B-evenement in 2015 tot de gratis bedrijvengids die vandaag zelfstandig wordt beheerd door Theuws Consulting.",
		images: [`${SITE_URL}/uploads/pages/og-over-ons.webp`],
	},
};

const beursPhotos = [
	{
		src: "/uploads/pages/beurs/beursvloer-drukte.webp",
		alt: "Volle beursvloer met honderden ondernemers",
	},
	{
		src: "/uploads/pages/beurs/schippers-groep.webp",
		alt: "Stand van de Schippers Groep: Passion for Food",
	},
	{ src: "/uploads/pages/beurs/dakar-truck.webp", alt: "Dakar rally-truck op het beursterrein" },
	{ src: "/uploads/pages/beurs/rally-auto.webp", alt: "Rally-auto van Van Loon Racing" },
	{
		src: "/uploads/pages/beurs/fortune-coffee.webp",
		alt: "Fortune Coffee met hun iconische koffiebeker",
	},
	{ src: "/uploads/pages/beurs/tue-raceauto.webp", alt: "TU/e Formula Student raceauto" },
	{ src: "/uploads/pages/beurs/industrierobot.webp", alt: "Industrierobot op de beursvloer" },
	{ src: "/uploads/pages/beurs/werken-in-de-kempen.webp", alt: "Stand van Werken In De Kempen" },
	{ src: "/uploads/pages/beurs/kbp-stand.webp", alt: "Stand Kempisch Bedrijvenpark en AB Brabant" },
	{ src: "/uploads/pages/beurs/merchandise-stand.webp", alt: "Stand van Merchandise.nl" },
	{
		src: "/uploads/pages/beurs/astronauten-bord.webp",
		alt: "Astronauten-fotobord bij het André Kuipers congres",
	},
	{
		src: "/uploads/pages/beurs/libra-service.webp",
		alt: "Stand van Libra Service: Netwerken in de Kempen",
	},
];

// AboutPage + Person JSON-LD: koppelt /over-ons aan de Organization-`@id`
// uit layout.tsx zodat Google's "About this site"-paneel en Knowledge Graph
// het entity-graph compleet kunnen oplezen.
const ABOUT_GRAPH = {
	"@context": "https://schema.org",
	"@graph": [
		aboutPageSchema({
			url: "/over-ons",
			name: "Over Ondernemen in de Kempen",
			description:
				"Het verhaal achter Ondernemen in de Kempen: van een groots B2B-evenement in 2015 tot de gratis bedrijvengids die vandaag zelfstandig wordt beheerd door Theuws Consulting.",
			primaryImageOfPage: "/uploads/pages/og-over-ons.webp",
			mainEntityId: ORG_ID,
		}),
		personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			url: "https://theuws.com",
			jobTitle: "Founder",
			worksForId: ORG_ID,
			image: "/uploads/pages/richard-podium.webp",
			description:
				"Ondernemer en bouwer uit Bladel. Founder van Ondernemen in de Kempen (sinds 2015) en Theuws Consulting.",
			sameAs: ["https://theuws.com", "https://metalbc.com"],
		}),
	],
};

export default async function OverOnsPage() {
	await trackPageView("/over-ons");
	return (
		<div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(ABOUT_GRAPH) }}
			/>
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Ons verhaal</h1>
			<p className="mt-2 text-lg text-gray-600">
				Van groots ondernemersevenement tot de bedrijvengids van de Kempen
			</p>

			{/* Hero — luchtfoto */}
			<div className="mt-8 overflow-hidden rounded-lg">
				<Image
					src="/uploads/pages/beurs/luchtfoto.webp"
					alt="Luchtfoto van het Ondernemen in de Kempen evenement — tenten van Van Ham Tenten &amp; Podia op het Kempisch Bedrijvenpark"
					width={1344}
					height={768}
					className="h-auto w-full"
					sizes="(max-width: 896px) 100vw, 896px"
					priority
				/>
			</div>

			<div className="mt-10 space-y-8 text-gray-700">
				{/* Inleiding */}
				<section>
					<p className="text-lg">
						Ondernemen in de Kempen begon niet als een website. Het begon als een{" "}
						<strong>groots evenement</strong> — een B2B-beurs die in 2015 duizenden ondernemers,
						bestuurders en studenten samenbracht in de Brabantse Kempen. Wat volgde was een beweging
						die de kracht van Kempisch ondernemerschap op de kaart zette.
					</p>
				</section>

				{/* De oprichters */}
				<section>
					<h2 className="text-2xl font-semibold text-gray-900">De mensen achter het initiatief</h2>
					<p className="mt-4">
						Ondernemen in de Kempen is ontstaan uit de samenwerking van vijf ondernemers die de
						handen ineensloegen om de kracht van Kempisch ondernemerschap zichtbaar te maken:
					</p>
					<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						<div className="rounded-lg border border-gray-200 bg-white p-4">
							<a
								href="https://www.linkedin.com/in/paulburgmans/"
								target="_blank"
								rel="noopener noreferrer"
								className="font-semibold text-[#0C7ABF] hover:underline"
							>
								Paul Burgmans
							</a>
							<p className="mt-1 text-sm text-gray-600">
								Ondernemer en oprichter van onder andere Cauda en Molen43. Verbinder en
								initiatiefnemer die ondernemers in de Kempen samenbrengt.
							</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4">
							<a
								href="https://www.linkedin.com/in/robbierens/"
								target="_blank"
								rel="noopener noreferrer"
								className="font-semibold text-[#0C7ABF] hover:underline"
							>
								Rob Bierens
							</a>
							<p className="mt-1 text-sm text-gray-600">
								Bedrijfskundige en oprichter van{" "}
								<a
									href="https://hkb-advies.nl/"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] hover:underline"
								>
									HKB Advies
								</a>
								. Verbond overheid, onderwijs en ondernemers in de regio.
							</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4">
							<a
								href="https://www.linkedin.com/in/antonieloonen/"
								target="_blank"
								rel="noopener noreferrer"
								className="font-semibold text-[#0C7ABF] hover:underline"
							>
								Antonie Loonen
							</a>
							<p className="mt-1 text-sm text-gray-600">
								Oprichter van Fortune Coffee. Bracht als ondernemer en netwerker het bedrijfsleven
								aan tafel.
							</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4">
							<p className="font-semibold text-gray-900">Ron Vosters</p>
							<p className="mt-1 text-sm text-gray-600">
								Eigenaar van Kempen Events. Realiseerde de imposante evenementlocatie op het
								Kempisch Bedrijvenpark.
							</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-white p-4">
							<a
								href="https://theuws.com/strategie/wie-ik-ben/"
								target="_blank"
								rel="noopener noreferrer"
								className="font-semibold text-[#0C7ABF] hover:underline"
							>
								Richard Theuws
							</a>
							<p className="mt-1 text-sm text-gray-600">
								Oprichter van de Metal Business Club en Theuws Consulting. Bouwde het digitale
								platform dat vandaag ondernemenindekempen.nl is.
							</p>
						</div>
					</div>
				</section>

				{/* Het evenement */}
				<section>
					<h2 className="text-2xl font-semibold text-gray-900">Het evenement</h2>
					<div className="mt-4 space-y-4">
						<p>
							Op het Kempisch Bedrijvenpark in Hapert verrezen de imposante tenten van{" "}
							<a
								href="/bedrijvengids/van-ham-tenten-podia-bv"
								className="font-medium text-[#0C7ABF] underline underline-offset-4 hover:text-[#0A6BA8]"
							>
								Van Ham Tenten &amp; Podia
							</a>
							. Onder de blauw-gouden topzeilschermen vond een beursdag plaats die zijn weerga niet
							kende in de regio: tientallen exposanten, van de Schippers Groep en Fortune Coffee tot
							Werken In De Kempen en het Kempisch Bedrijvenpark. Rally-voertuigen van onder andere
							Eric van Loon stonden opgesteld naast een TU/e Formula Student raceauto en een
							industrierobot.
						</p>

						{/* André Kuipers */}
						<div className="flex flex-col gap-4 sm:flex-row">
							<div className="sm:w-1/2">
								<Image
									src="/uploads/pages/beurs/andre-kuipers.webp"
									alt="TechniekPact on tour met André Kuipers — presentatie op het congres"
									width={800}
									height={600}
									className="h-auto w-full rounded-lg"
									sizes="(max-width: 640px) 100vw, 50vw"
								/>
							</div>
							<div className="sm:w-1/2">
								<p>
									Hoogtepunt van het programma was het{" "}
									<strong>congres met astronaut André Kuipers</strong>, georganiseerd in het kader
									van TechniekPact on tour. Kuipers sprak over innovatie, techniek en de toekomst —
									thema's die naadloos aansloten bij de ambitie van de Kempen om zich te profileren
									als innovatieve ondernemersregio aan de rand van Brainport.
								</p>
							</div>
						</div>

						<p>
							Alle middelbare scholen uit de regio waren betrokken, waardoor het evenement niet
							alleen een ontmoetingsplaats was voor gevestigde ondernemers, maar ook een
							inspiratiebron voor de volgende generatie. Duizenden bezoekers kwamen af op het
							evenement, dat een dag lang het kloppend hart van Kempisch ondernemerschap vormde.
						</p>
					</div>
				</section>

				{/* Fotogalerij */}
				<section>
					<h2 className="text-2xl font-semibold text-gray-900">Impressie</h2>
					<div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
						{beursPhotos.map((photo) => (
							<div key={photo.src} className="overflow-hidden rounded-lg">
								<Image
									src={photo.src}
									alt={photo.alt}
									width={400}
									height={300}
									className="h-32 w-full object-cover transition-transform hover:scale-105 sm:h-40"
									sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, 25vw"
								/>
							</div>
						))}
					</div>
				</section>

				{/* OIDK kaartjes */}
				<section>
					<div className="flex flex-col gap-4 sm:flex-row-reverse">
						<div className="sm:w-2/5">
							<Image
								src="/uploads/pages/beurs/oidk-kaartjes.webp"
								alt="Ondernemen in de Kempen visitekaartjes en inschrijfvaas op de beurs"
								width={720}
								height={960}
								className="h-auto w-full rounded-lg"
								sizes="(max-width: 640px) 100vw, 40vw"
							/>
						</div>
						<div className="sm:w-3/5">
							<h2 className="text-2xl font-semibold text-gray-900">Van beurs naar platform</h2>
							<p className="mt-4">
								Tijdens het evenement verzamelden we visitekaartjes en bedrijfsgegevens — het
								startschot voor wat vandaag <strong>ondernemenindekempen.nl</strong> is. De eerste
								versie van de website, met 236 bedrijfsprofielen, kwam in 2015 tot stand als
								samenwerkingsproject van meerdere regionale partijen.
							</p>
							<p className="mt-4">
								Het evenement ging in de jaren daarna verder als <strong>KempenTech</strong> — een
								vervolg dat de nadruk legde op technologie en innovatie in de regio.
							</p>
						</div>
					</div>
				</section>

				{/* Partners */}
				<section>
					<h2 className="text-2xl font-semibold text-gray-900">Mede mogelijk gemaakt door</h2>
					<p className="mt-4">
						De eerste versie van Ondernemen in de Kempen in 2015 was niet mogelijk geweest zonder de
						steun en het vertrouwen van regionale partners:
					</p>
					<div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4">
							<h3 className="font-semibold text-gray-900">Provincie Noord-Brabant</h3>
							<p className="mt-1 text-sm text-gray-600">
								Stimulering van regionaal ondernemerschap en economische ontwikkeling in de Kempen
							</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4">
							<h3 className="font-semibold text-gray-900">Huis van de Brabantse Kempen</h3>
							<p className="mt-1 text-sm text-gray-600">
								Samenwerkingsverband voor de ontwikkeling en promotie van de Kempen
							</p>
						</div>
						<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4">
							<h3 className="font-semibold text-gray-900">Ondernemersverenigingen</h3>
							<p className="mt-1 text-sm text-gray-600">
								De lokale ondernemersverenigingen van de Brabantse Kempen die hun leden
								mobiliseerden
							</p>
						</div>
					</div>
				</section>

				{/* Eerbetoon Boy Swachten */}
				<section className="rounded-lg border border-gray-200 bg-gray-50 p-6">
					<h2 className="text-xl font-semibold text-gray-900">In herinnering aan Boy Swachten</h2>
					<p className="mt-3">
						Wij willen onze uitdrukkelijke dank uitspreken aan wijlen <strong>Boy Swachten</strong>,
						toenmalig burgemeester van de gemeente Bladel. Zonder zijn enthousiaste steun, zijn
						verbindende rol en zijn onvoorwaardelijke geloof in de kracht van Kempisch
						ondernemerschap was dit evenement — en daarmee dit platform — nooit mogelijk geweest.
					</p>
					<p className="mt-3">
						Boy Swachten was een burgemeester die bouwde aan bruggen tussen ondernemers, onderwijs
						en overheid. Zijn nalatenschap leeft voort in alles wat Ondernemen in de Kempen vandaag
						vertegenwoordigt.
					</p>
				</section>

				{/* Vandaag */}
				<section>
					<h2 className="text-2xl font-semibold text-gray-900">Vandaag — eigen initiatief 2026</h2>
					<div className="space-y-4">
						<p>
							De volledig vernieuwde versie uit 2026 is een voortzetting van het oorspronkelijke
							initiatief, op eigen initiatief van{" "}
							<a
								href="#over-richard"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Richard Theuws
							</a>{" "}
							(
							<a
								href="https://theuws.com"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Theuws Consulting
							</a>
							). Het platform wordt nu zelfstandig beheerd en doorontwikkeld.
						</p>
						<p>
							Wat begon als een regionale beurs met 236 visitekaartjes is uitgegroeid tot een
							uitgebreide gratis bedrijvengids voor de Kempen met ~32.000 bedrijfsprofielen, een
							kennisbank vol praktische artikelen, gemeente-gidsen voor alle 48 Kempische gemeenten
							en een actief nieuws- en evenementenplatform. De missie blijft hetzelfde:{" "}
							<strong>Kempische ondernemers verbinden</strong>.
						</p>
					</div>
				</section>

				{/* Waarom is dit gratis? */}
				<section
					id="waarom-gratis"
					className="scroll-mt-8 rounded-lg border border-gray-200 bg-[#FDF8F3] p-6"
				>
					<h2 className="text-xl font-semibold text-gray-900">Waarom is dit gratis?</h2>
					<div className="mt-3 space-y-3 text-gray-700">
						<p>
							Een platform met ~32.000 bedrijfsprofielen, een kennisbank, nieuws en evenementen —
							dat klinkt als iets waar een verdienmodel achter hoort te zitten. De eerlijke vraag is
							dan: <strong>wat is de catch?</strong> Het antwoord: die is er niet, en dat kan ik
							hard maken. Niet omdat ik een heilige ben, maar omdat ik precies weet wat ík eruit
							haal — en dat is geen geld en geen data.
						</p>
						<p>
							<strong>Wat ik eruit haal, zijn reputatie, goodwill en relaties.</strong> Ik bouw dit
							volledig zelf: elke regel code, elke illustratie. Het draait op mijn eigen servers, en
							met AI bouw en onderhoud ik het in een fractie van de tijd die dat vroeger zou kosten.
							Het is een prestigeproject — een demonstratie van wat ik kan, en daarmee het
							visitekaartje van mijn vakmanschap. Werkt het, dan levert het goodwill op bij de
							ondernemers om me heen met wie ik mijn hele leven al samenwerk. En goodwill verdien je
							maar op één manier: door mensen goed te behandelen. Daarom wijzen mijn belang en het
							jouwe dezelfde kant op.
						</p>
						<p>
							<strong>Gratis betekent bovendien vrij.</strong> Zou ik geld vragen, dan zou ik ook
							iets moeten leveren — verplichtingen, kleine lettertjes, adverteerders die meekijken.
							Nu ben ik niemand iets verschuldigd en kan ik het platform zuiver, onafhankelijk en
							privacyvriendelijk houden. Dat is precies waaróm de privacybelofte op deze site
							geloofwaardig is: er is geen commerciële machine die jouw gegevens nodig heeft. Er
							valt niets te verkopen, dus er wordt niets verzameld om te verkopen.
						</p>
						<p>
							En het stopt niet zomaar. Een deel van de techniek die ik hier bouw, heb ik óók nodig
							voor de{" "}
							<a
								href="https://metalbc.com"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Metal Business Club
							</a>{" "}
							— mijn eigen ondernemersvereniging, die ik hier ook gewoon openlijk promoot. Dit
							project is dus geen liefdadigheid die op losse goodwill draait, maar gekoppeld aan
							mijn kernwerk. Zelf zoek ik geen klanten via deze gids; mijn werk ís de Metal Business
							Club. Wat ik hier opbouw is wat op de lange termijn altijd het meest oplevert:{" "}
							<em>it&apos;s not what you know, it&apos;s who you know and how they know you.</em>
						</p>
						<p className="text-sm text-gray-600">
							Meer over de persoon achter dit platform lees je{" "}
							<a
								href="#over-richard"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								hieronder
							</a>
							.
						</p>
					</div>
				</section>

				{/* Richard Theuws */}
				<section
					id="over-richard"
					className="mt-4 scroll-mt-8 rounded-lg border border-gray-200 bg-white p-6"
				>
					<div className="flex flex-col gap-6 sm:flex-row">
						<div className="flex-shrink-0 sm:w-48">
							<Image
								src="/uploads/pages/richard-podium.webp"
								alt="Richard Theuws"
								width={600}
								height={800}
								className="h-auto w-full rounded-lg sm:w-48"
								sizes="(max-width: 640px) 100vw, 192px"
							/>
						</div>
						<div className="flex-1">
							<h2 className="text-xl font-semibold text-gray-900">Over Richard Theuws</h2>
							<p className="mt-3 text-gray-700">
								Richard Theuws is ondernemer, bouwer en verbinder uit Bladel. In 2003 richtte hij
								Merchandise.nl op, dat uitgroeide tot marktleider. In 2009 werd hij verkozen tot
								Creatiefste Ondernemer van Nederland via de ZIBB Business Challenge. Dat bedrijf
								draait vandaag verder als{" "}
								<a
									href="https://nimadmerchandise.nl"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
								>
									NIMAD Merchandise
								</a>{" "}
								(consumer-merk blijft{" "}
								<a
									href="https://merchandise.nl"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
								>
									Merchandise.nl
								</a>
								) — zo&apos;n acht uur per week onderhoud, geen primaire focus meer.
							</p>
							<p className="mt-3 text-gray-700">
								Zijn primaire ondernemerschap ligt vandaag bij drie ventures. Veruit de grootste is
								de{" "}
								<a
									href="https://metalbc.com"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
								>
									Metal Business Club
								</a>{" "}
								— een internationale businessclub met 27 chapters in drie landen, waar hij zijn
								meeste tijd en energie in steekt. Daarnaast adviseert hij vanuit{" "}
								<a
									href="https://theuws.com"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
								>
									Theuws Consulting
								</a>{" "}
								over strategie en technologie, en werkt hij aan{" "}
								<a
									href="https://eindhoven-edge.nl"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
								>
									Eindhoven Edge
								</a>{" "}
								(events). Ondernemen in de Kempen bouwt hij op persoonlijke titel, als non-profit
								platform naast zijn commerciële werk. Eerder bouwde hij het zorgplatform voor zijn
								dochter Sara en werkt hij aan projecten als{" "}
								<a
									href="https://reign-of-brabant.nl"
									target="_blank"
									rel="noopener noreferrer"
									className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
								>
									Reign of Brabant
								</a>
								.
							</p>
							<p className="mt-3 text-sm text-gray-600">
								Zijn aanpak? Geen bullshit, wel resultaat. Dingen bouwen die ertoe doen, met de
								tools van vandaag. Dit platform is daar een voorbeeld van.
							</p>
							<div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
								<a
									href="https://theuws.com"
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex items-center gap-2 text-sm text-[#0C7ABF] hover:text-[#0a6aa3]"
								>
									<img
										src="/theuws-logo.svg"
										alt="Theuws Consulting"
										width={24}
										height={24}
										className="h-6 w-6"
									/>
									<span className="underline underline-offset-2">theuws.com</span>
								</a>
								<Link
									href="/kennisbank/leren-door-bouwen-waarom-ik-dit-platform-bouw"
									className="text-sm text-gray-500 underline underline-offset-2 hover:text-gray-700"
								>
									Waarom ik dit bouw →
								</Link>
							</div>
						</div>
					</div>
				</section>

				{/* CTA */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Ondersteunen of samenwerken?</h2>
					<p>
						Wil je meer informatie of dit initiatief ondersteunen met je ondernemersvereniging,
						gemeente of organisatie? Neem dan gerust{" "}
						<Link
							href="/contact"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							contact
						</Link>{" "}
						op.
					</p>
				</section>
			</div>
		</div>
	);
}
