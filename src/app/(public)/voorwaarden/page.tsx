import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

const description =
	"Algemene voorwaarden van Ondernemen in de Kempen, de gratis bedrijvengids voor de Kempen.";

export const metadata: Metadata = {
	title: "Algemene Voorwaarden",
	description,
	alternates: { canonical: "/voorwaarden" },
	openGraph: {
		title: "Algemene Voorwaarden — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/voorwaarden`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
	},
	twitter: {
		card: "summary",
		title: "Algemene Voorwaarden — Ondernemen in de Kempen",
		description,
	},
};

export default async function VoorwaardenPage() {
	await trackPageView("/voorwaarden");
	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Algemene Voorwaarden</h1>
			<p className="mt-4 text-sm text-gray-500">Laatst bijgewerkt: april 2026</p>

			<div className="mt-8 space-y-8 text-gray-700">
				<section>
					<h2 className="text-lg font-semibold text-gray-900">1. Algemeen</h2>
					<p className="mt-2">
						Ondernemen in de Kempen (ondernemenindekempen.nl) is een gratis, non-profit
						bedrijvengids voor ondernemers in de Kempen (Noord-Brabant en Belgisch Limburg). De site
						wordt beheerd door:
					</p>
					<div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm">
						<p className="font-medium text-gray-900">Theuws Consulting</p>
						<p className="mt-1">Bèrschotten 15, 5531 NW Bladel</p>
						<p className="mt-1">KvK: 71820132</p>
					</div>
					<p className="mt-3">
						Door gebruik te maken van deze website stemt u in met deze algemene voorwaarden. De
						dienstverlening is volledig gratis — er zijn geen betaalmuren, premium vermeldingen of
						verborgen kosten. Bedrijfsgegevens worden niet verkocht aan derden.
					</p>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">2. Gebruik van de site</h2>
					<p className="mt-2">
						U mag deze website gebruiken voor het zoeken naar bedrijven in de Kempen, het aanmelden
						of in beheer nemen van uw eigen bedrijfsprofiel, het plaatsen van nieuws en evenementen,
						en het raadplegen van de kennisbank.
					</p>
					<p className="mt-2">Het is niet toegestaan om:</p>
					<ul className="mt-2 list-inside list-disc space-y-1 text-sm">
						<li>
							De site te gebruiken voor spam, ongewenste commerciele berichten of misleidende
							informatie
						</li>
						<li>
							Geautomatiseerde systemen (bots, scrapers) in te zetten om grote hoeveelheden gegevens
							te verzamelen zonder toestemming
						</li>
						<li>
							Opzettelijk onjuiste bedrijfsgegevens te plaatsen of profielen van anderen te
							manipuleren
						</li>
						<li>
							De werking van de site te verstoren of te proberen ongeautoriseerde toegang te
							verkrijgen tot beveiligde delen
						</li>
						<li>
							Content te plaatsen die in strijd is met de wet, de goede zeden of de rechten van
							derden
						</li>
					</ul>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">3. Bedrijfsprofielen</h2>
					<p className="mt-2">
						De bedrijvengids bevat profielen die op twee manieren tot stand komen:
					</p>
					<ul className="mt-2 list-inside list-disc space-y-1 text-sm">
						<li>
							<strong>Openbare bronnen</strong> — Bedrijfsgegevens worden verzameld uit openbare
							registers zoals de Kamer van Koophandel (KvK) en OpenKVK. Deze gegevens zijn publiek
							beschikbaar.
						</li>
						<li>
							<strong>Zelf aangemeld</strong> — Ondernemers kunnen zich vrijwillig aanmelden via het
							aanmeldformulier op de website.
						</li>
					</ul>
					<p className="mt-2">
						Ondernemers kunnen hun bedrijfsprofiel in beheer nemen om zelf de gegevens bij te
						werken, aan te vullen met een beschrijving, logo, afbeeldingen, en contactinformatie.
					</p>
					<p className="mt-2">
						Bent u het niet eens met de vermelding van uw bedrijf? U kunt op elk moment bezwaar
						maken via de bezwaarprocedure op de bedrijfspagina of door contact op te nemen via{" "}
						<a
							href="mailto:info@ondernemenindekempen.nl"
							className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							info@ondernemenindekempen.nl
						</a>
						. Wij verwijderen uw vermelding dan zo spoedig mogelijk.
					</p>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">
						4. Door gebruikers geplaatste content
					</h2>
					<p className="mt-2">
						Gebruikers kunnen via hun profiel content plaatsen, zoals nieuwsberichten, evenementen,
						bedrijfsbeschrijvingen, logo's en afbeeldingen. De verantwoordelijkheid voor de
						juistheid en rechtmatigheid van deze content ligt bij de gebruiker die deze plaatst.
					</p>
					<p className="mt-2">
						Ondernemen in de Kempen behoudt zich het recht voor om geplaatste content te modereren,
						aan te passen of te verwijderen, onder meer wanneer deze:
					</p>
					<ul className="mt-2 list-inside list-disc space-y-1 text-sm">
						<li>Onjuist, misleidend of niet relevant is voor de Kempen</li>
						<li>In strijd is met de wet of de rechten van derden</li>
						<li>Beledigend, discriminerend of anderszins ongepast is</li>
						<li>
							Spam bevat of uitsluitend bedoeld is voor commerciele promotie buiten het
							bedrijfsprofiel
						</li>
					</ul>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">5. Intellectueel eigendom</h2>
					<p className="mt-2">
						De content die gebruikers plaatsen (teksten, logo's, afbeeldingen) blijft eigendom van
						de respectievelijke rechthebbenden. Ondernemen in de Kempen claimt geen eigendomsrecht
						op door gebruikers aangeleverde content.
					</p>
					<p className="mt-2">
						Door content te plaatsen op de website verleent u Ondernemen in de Kempen een
						niet-exclusieve, wereldwijde, royaltyvrije licentie om deze content te tonen op de site
						en te gebruiken in gerelateerde communicatie (zoals nieuwsbrieven en sociale media) in
						het kader van de bedrijvengids. Deze licentie vervalt bij verwijdering van uw content,
						met uitzondering van reeds verzonden nieuwsbrieven en archivering.
					</p>
					<p className="mt-2">
						De vormgeving en redactionele content van de website (zoals kennisbankartikelen) zijn
						auteursrechtelijk beschermd en eigendom van Ondernemen in de Kempen / Theuws Consulting.
						Overname is toegestaan met duidelijke bronvermelding en link naar de oorspronkelijke
						pagina; grootschalige overname vereist voorafgaande schriftelijke toestemming.
					</p>
					<p className="mt-2">
						Logo's en handelsnamen van derden worden waar getoond gebruikt onder{" "}
						<em>nominative fair use</em> — puur om naar de betreffende producten of bedrijven te
						verwijzen. Rechthebbenden kunnen verwijdering verzoeken via{" "}
						<a
							href="mailto:info@ondernemenindekempen.nl"
							className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							info@ondernemenindekempen.nl
						</a>
						.
					</p>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">6. Aansprakelijkheid</h2>
					<p className="mt-2">
						Ondernemen in de Kempen stelt de bedrijvengids met zorg samen, maar kan niet garanderen
						dat alle informatie op de site te allen tijde volledig, actueel en juist is. De site
						wordt aangeboden "zoals deze is" (as-is), zonder enige garantie.
					</p>
					<p className="mt-2">Ondernemen in de Kempen is niet aansprakelijk voor:</p>
					<ul className="mt-2 list-inside list-disc space-y-1 text-sm">
						<li>
							Schade die voortvloeit uit het gebruik van of het vertrouwen op informatie op deze
							site
						</li>
						<li>
							Onjuiste of verouderde bedrijfsgegevens, ongeacht of deze uit openbare bronnen of van
							gebruikers afkomstig zijn
						</li>
						<li>Handelen of nalaten van op de site vermelde bedrijven</li>
						<li>
							De beschikbaarheid of het functioneren van de website of tijdelijke onderbrekingen
						</li>
						<li>Inhoud van externe websites waarnaar vanaf deze site wordt verwezen</li>
					</ul>
					<p className="mt-2">
						De kennisbankartikelen zijn bedoeld als algemene informatie en vormen geen professioneel
						advies. Raadpleeg altijd een deskundige voor specifiek advies over uw situatie.
					</p>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">
						7. Wijzigingen aan deze voorwaarden
					</h2>
					<p className="mt-2">
						Ondernemen in de Kempen behoudt zich het recht voor om deze algemene voorwaarden op elk
						moment aan te passen. Wijzigingen worden op deze pagina gepubliceerd met een bijgewerkte
						datum. Door de site na een wijziging te blijven gebruiken, stemt u in met de aangepaste
						voorwaarden.
					</p>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">8. Toepasselijk recht</h2>
					<p className="mt-2">
						Op deze voorwaarden is Nederlands recht van toepassing. Geschillen worden bij voorkeur
						in onderling overleg opgelost. Lukt dat niet, dan zijn de Nederlandse rechtbanken
						bevoegd — in eerste aanleg de rechtbank Oost-Brabant, tenzij dwingend recht een andere
						rechter aanwijst (bijv. voor consumenten).
					</p>
				</section>

				<section>
					<h2 className="text-lg font-semibold text-gray-900">9. Contact</h2>
					<p className="mt-2">
						Heeft u vragen over deze voorwaarden? Neem dan contact met ons op via de{" "}
						<Link
							href="/contact"
							className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							contactpagina
						</Link>{" "}
						of stuur een e-mail naar{" "}
						<a
							href="mailto:info@ondernemenindekempen.nl"
							className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							info@ondernemenindekempen.nl
						</a>
						.
					</p>
				</section>
			</div>
		</div>
	);
}
