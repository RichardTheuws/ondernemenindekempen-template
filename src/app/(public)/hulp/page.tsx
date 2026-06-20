import { AccordionItem } from "@/components/accordion-item";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Hulp",
	description:
		"Veelgestelde vragen over Ondernemen in de Kempen. Informatie voor bezoekers, ondernemers en over de site.",
	alternates: { canonical: "/hulp" },
	openGraph: {
		title: "Hulp — Ondernemen in de Kempen",
		description:
			"Veelgestelde vragen over Ondernemen in de Kempen. Informatie voor bezoekers, ondernemers en over de site.",
		url: `${SITE_URL}/hulp`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
	},
	twitter: {
		card: "summary",
		title: "Hulp — Ondernemen in de Kempen",
		description:
			"Veelgestelde vragen over Ondernemen in de Kempen. Informatie voor bezoekers, ondernemers en over de site.",
	},
};

export default async function HulpPage() {
	await trackPageView("/hulp");

	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Veelgestelde vragen</h1>
			<p className="mt-4 text-gray-600">
				Hieronder vind je antwoorden op de meest gestelde vragen over Ondernemen in de Kempen.
			</p>

			{/* Voor bezoekers */}
			<section className="mt-10">
				<h2 className="text-xl font-semibold text-gray-900">Voor bezoekers</h2>
				<div className="mt-4">
					<AccordionItem question="Hoe werkt de bedrijvengids?">
						<p>
							Ondernemen in de Kempen is een gratis bedrijvengids voor ondernemers in de Kempen
							regio (48 gemeenten in Noord-Brabant en Belgisch Limburg). Je kunt bedrijven zoeken op
							naam, categorie of locatie. Elk bedrijf heeft een eigen profielpagina met
							contactgegevens, beschrijving, logo, foto&apos;s en meer.
						</p>
						<p className="mt-2">
							Daarnaast bieden we een{" "}
							<Link
								href="/kennisbank"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								kennisbank
							</Link>{" "}
							met artikelen over ondernemen in de regio, een{" "}
							<Link
								href="/nieuws"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								nieuwsoverzicht
							</Link>{" "}
							en een{" "}
							<Link
								href="/evenementen"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								evenementenkalender
							</Link>{" "}
							met activiteiten uit de hele Kempen.
						</p>
					</AccordionItem>
					<AccordionItem question="Hoe zoek ik een bedrijf?">
						<p>Er zijn meerdere manieren om bedrijven te vinden:</p>
						<ul className="mt-2 list-disc space-y-1 pl-5">
							<li>
								<strong>Zoekbalk</strong> — typ een bedrijfsnaam, activiteit of product in de
								zoekbalk bovenaan elke pagina
							</li>
							<li>
								<strong>Categorieën</strong> — blader door de{" "}
								<Link
									href="/bedrijvengids"
									className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
								>
									bedrijvengids
								</Link>{" "}
								via 70 categorieën zoals Bouw, Horeca, Zorg of ICT
							</li>
							<li>
								<strong>Gemeente</strong> — filter op je eigen gemeente of bekijk de{" "}
								<Link
									href="/de-kempen"
									className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
								>
									gemeente-gidsen
								</Link>
							</li>
							<li>
								<strong>Verenigingen</strong> — zoek via{" "}
								<Link
									href="/verenigingen"
									className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
								>
									lokale ondernemersverenigingen
								</Link>
							</li>
						</ul>
					</AccordionItem>
					<AccordionItem question="Kan ik een bedrijf aanmelden?">
						<p>
							Ja! Elk bedrijf in de Kempen kan zich gratis aanmelden. Ga naar de{" "}
							<Link
								href="/aanmelden"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								aanmeldpagina
							</Link>{" "}
							en vul de gegevens in. Je voert je KvK-nummer in, waarna je basisgegevens automatisch
							worden opgehaald. Na controle wordt je bedrijf toegevoegd aan de gids.
						</p>
						<p className="mt-2">
							Is je bedrijf al vermeld? Dan kun je het profiel{" "}
							<Link
								href="/profiel-claimen"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								in beheer nemen
							</Link>{" "}
							om het zelf bij te werken.
						</p>
					</AccordionItem>
					<AccordionItem question="Hoe meld ik onjuiste gegevens?">
						<p>
							Op elke bedrijfspagina vind je onderaan de knop "Rapporteer". Klik hierop om een
							melding te doen. Je kunt aangeven wat er niet klopt (bijv. verkeerde contactgegevens,
							bedrijf gestopt, of andere onjuistheid) en optioneel je e-mailadres achterlaten zodat
							we je op de hoogte kunnen houden van de afhandeling.
						</p>
					</AccordionItem>
					<AccordionItem question="Wat zijn de gemeente-gidsen?">
						<p>
							Voor alle 48 gemeenten in de Kempen hebben we een eigen pagina met een overzicht van
							lokale bedrijven, nieuws en evenementen. Via{" "}
							<Link
								href="/de-kempen"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								De Kempen
							</Link>{" "}
							vind je de volledige lijst van Nederlandse en Belgische Kempen-gemeenten.
						</p>
					</AccordionItem>
					<AccordionItem question="Wat is de kennisbank?">
						<p>
							De{" "}
							<Link
								href="/kennisbank"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								kennisbank
							</Link>{" "}
							bevat praktische artikelen over ondernemen in de Kempen — van subsidies en netwerktips
							tot branche-specifieke informatie. Artikelen worden gekoppeld aan relevante bedrijven
							in de regio, zodat je direct ziet welke ondernemers actief zijn in dat vakgebied.
						</p>
					</AccordionItem>
				</div>
			</section>

			{/* Voor ondernemers */}
			<section className="mt-10">
				<h2 className="text-xl font-semibold text-gray-900">Voor ondernemers</h2>
				<div className="mt-4">
					<AccordionItem question="Hoe neem ik mijn profiel in beheer?">
						<p>
							Als je bedrijf al in de gids staat, kun je het profiel in beheer nemen om het zelf bij
							te werken. Ga naar je bedrijfspagina en klik op "Profiel beheren", of ga direct naar
							de{" "}
							<Link
								href="/profiel-claimen"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								beheerpagina
							</Link>
							. Vul je e-mailadres in — je ontvangt een verificatielink waarmee je toegang krijgt
							tot je dashboard. Het hele proces duurt minder dan een minuut.
						</p>
					</AccordionItem>
					<AccordionItem question="Wat kan ik doen met een beheerd profiel?">
						<p>
							Na het in beheer nemen van je profiel krijg je toegang tot een eigen dashboard waarmee
							je:
						</p>
						<ul className="mt-2 list-disc space-y-1 pl-5">
							<li>
								Je bedrijfsgegevens bijwerken (bedrijfsnaam, KvK-nummer, BTW-nummer, adres,
								contactpersoon, telefoon, e-mail, website, omschrijving)
							</li>
							<li>Je logo en tot 4 bedrijfsfoto&apos;s uploaden of wijzigen</li>
							<li>
								Maximaal 3 categorie&euml;n kiezen die bij je bedrijf passen — categorie&euml;n
								helpen bezoekers om je bedrijf te vinden via de bedrijvengids filters
							</li>
							<li>
								Maximaal 10 tags toevoegen die je producten, diensten en specialisaties beschrijven
								— tags verbeteren de vindbaarheid van je bedrijf in de zoekfunctie
							</li>
							<li>
								Nieuwsberichten plaatsen die verschijnen op je profiel en in het nieuwsoverzicht
							</li>
							<li>Evenementen aanmaken die zichtbaar worden in de evenementenkalender</li>
						</ul>
						<p className="mt-2">
							<strong>Let op:</strong> de URL van je profiel (slug) wordt automatisch bepaald op
							basis van je bedrijfsnaam en kan niet handmatig gewijzigd worden.
						</p>
					</AccordionItem>
					<AccordionItem question="Hoe plaats ik nieuws of evenementen?">
						<p>
							In je{" "}
							<Link
								href="/profiel"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								profieldashboard
							</Link>{" "}
							vind je de secties "Nieuws" en "Evenementen". Klik op "Nieuw bericht" of "Nieuw
							evenement" om content te plaatsen.
						</p>
						<p className="mt-2">
							Bij evenementen kun je de datum, locatie, kosten en een beschrijving opgeven. Bij
							nieuwsberichten kun je een titel, tekst en optioneel een link naar een extern artikel
							toevoegen. Alle content wordt na plaatsing direct zichtbaar op de site.
						</p>
					</AccordionItem>
					<AccordionItem question="Kost een profiel of vermelding geld?">
						<p>
							Nee, alles is volledig gratis. Er zijn geen betaalde vermeldingen, geen premium
							functies, geen advertentiekosten en geen verborgen abonnementen. Alle bedrijven worden
							gelijk behandeld — of je nu een eenmanszaak bent of een groot bedrijf.
						</p>
						<p className="mt-2">
							Lees meer over waarom dit gratis is op onze{" "}
							<Link
								href="/over-ons"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								over ons
							</Link>{" "}
							pagina.
						</p>
					</AccordionItem>
					<AccordionItem question="Hoe werkt de berichtenbox?">
						<p>
							Beheerde profielen kunnen berichten ontvangen van bezoekers en andere ondernemers. Op
							elke bedrijfspagina van een beheerd profiel verschijnt een "Stuur bericht" knop.
							Inkomende berichten zijn te vinden in je profieldashboard.
						</p>
					</AccordionItem>
					<AccordionItem question="Hoe koppel ik mijn Telegram-account?">
						<p>
							In je profielinstellingen vind je de optie "Telegram koppelen". Je krijgt een unieke
							code die je naar onze Telegram-bot stuurt. Na koppeling ontvang je direct meldingen
							over nieuwe berichten, zodat je snel kunt reageren — ook als je niet op de site bent
							ingelogd.
						</p>
					</AccordionItem>
					<AccordionItem question="Hoe wijzig ik mijn wachtwoord of e-mailadres?">
						<p>
							In je profieldashboard vind je onder "Instellingen" de mogelijkheid om je wachtwoord
							te wijzigen. Ben je je wachtwoord vergeten? Op de inlogpagina vind je een link om een
							nieuw wachtwoord aan te vragen via e-mail.
						</p>
					</AccordionItem>
				</div>
			</section>

			{/* Over de site */}
			<section className="mt-10">
				<h2 className="text-xl font-semibold text-gray-900">Over de site</h2>
				<div className="mt-4">
					<AccordionItem question="Wat is Ondernemen in de Kempen?">
						<p>
							Ondernemen in de Kempen is een gratis, non-profit bedrijvengids voor ondernemers in de
							Kempen. Het platform omvat 48 gemeenten in Noord-Brabant en Belgisch Limburg en bevat
							duizenden bedrijfsprofielen. Het initiatief is gestart in 2015 als een groots
							B2B-evenement en is sindsdien uitgegroeid tot het digitale platform dat het vandaag
							is.
						</p>
						<p className="mt-2">
							Lees het volledige verhaal op onze{" "}
							<Link
								href="/over-ons"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								over ons
							</Link>{" "}
							pagina.
						</p>
					</AccordionItem>
					<AccordionItem question="Kost het geld?">
						<p>
							Nee, Ondernemen in de Kempen is volledig gratis. Er zijn geen betaalde vermeldingen,
							geen premium functies en geen verborgen kosten. Alle bedrijven worden gelijk
							behandeld. We draaien op eigen servers en programmeren alles zelf — daardoor kunnen we
							dit platform kosteloos aanbieden.
						</p>
					</AccordionItem>
					<AccordionItem question="Wie beheert deze site?">
						<p>
							De site wordt beheerd door{" "}
							<a
								href="https://theuws.com"
								target="_blank"
								rel="noopener noreferrer"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								Richard Theuws
							</a>{" "}
							uit Bladel. Hij is ondernemer, oprichter van de Metal Business Club en Theuws
							Consulting, en de technische bouwer van dit platform. Voor vragen of opmerkingen kunt
							je contact opnemen via de{" "}
							<Link
								href="/contact"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								contactpagina
							</Link>
							, het feedbackformulier (rechtsonder op elke pagina), of per e-mail.
						</p>
					</AccordionItem>
					<AccordionItem question="Waar komen de bedrijfsgegevens vandaan?">
						<p>
							De basisgegevens van bedrijven zijn afkomstig uit openbare bronnen, waaronder het
							Handelsregister van de Kamer van Koophandel. Ondernemers die hun profiel in beheer
							nemen kunnen deze gegevens aanvullen en bijwerken met actuele informatie, foto&apos;s
							en een uitgebreidere beschrijving.
						</p>
					</AccordionItem>
					<AccordionItem question="Privacy en gegevensverwerking">
						<p>
							Wij respecteren je privacy. Bedrijfsgegevens zijn afkomstig uit openbare bronnen en
							worden uitsluitend gebruikt voor de bedrijvengids. Persoonlijke gegevens worden niet
							verkocht of gedeeld met derden. We gebruiken geen tracking-cookies voor advertenties.
						</p>
						<p className="mt-2">
							Meer informatie vind je in ons{" "}
							<Link
								href="/privacy"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								privacybeleid
							</Link>
							.
						</p>
					</AccordionItem>
					<AccordionItem question="Kan ik feedback geven over de site?">
						<p>
							Absoluut! Rechtsonder op elke pagina vind je een feedbackknop. Je kunt daar
							suggesties, complimenten of problemen melden. Alle feedback wordt gelezen en waar
							mogelijk verwerkt in verbeteringen aan het platform.
						</p>
					</AccordionItem>
					<AccordionItem question="Wat is er de laatste tijd veranderd aan de site?">
						<p>
							We houden alle wijzigingen openbaar bij op de{" "}
							<Link
								href="/ontwikkeling"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								ontwikkelingspagina
							</Link>
							. Per release staat daar in begrijpelijke taal wat er veranderd is en wat dat concreet
							betekent voor bezoekers en ondernemers.
						</p>
					</AccordionItem>
					<AccordionItem question="Ik ben een vereniging — kan ik samenwerken?">
						<p>
							Ja! Ondernemersverenigingen, brancheverenigingen en lokale organisaties zijn welkom om
							samen te werken. We kunnen je vereniging koppelen aan de gids, zodat je leden
							zichtbaar worden als onderdeel van je netwerk. Bekijk de{" "}
							<Link
								href="/verenigingen"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								verenigingenpagina
							</Link>{" "}
							of neem{" "}
							<Link
								href="/contact"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								contact
							</Link>{" "}
							op.
						</p>
					</AccordionItem>
				</div>
			</section>

			{/* CTA */}
			<div className="mt-12 rounded-lg border border-gray-200 bg-[#FDF8F3] p-6 text-center">
				<h2 className="text-lg font-semibold text-gray-900">Staat je vraag er niet bij?</h2>
				<p className="mt-2 text-sm text-gray-600">
					Neem gerust{" "}
					<Link
						href="/contact"
						className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						contact
					</Link>{" "}
					met ons op. We proberen zo snel mogelijk te reageren, afhankelijk van drukte en
					beschikbaarheid.
				</p>
			</div>
		</div>
	);
}
