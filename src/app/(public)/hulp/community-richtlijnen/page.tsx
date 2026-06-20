import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Community-richtlijnen",
	description:
		"De huisregels voor het forum en Vraag & aanbod op Ondernemen in de Kempen. Kort, helder, en waarom we ze hebben.",
	alternates: { canonical: "/hulp/community-richtlijnen" },
	openGraph: {
		title: "Community-richtlijnen — Ondernemen in de Kempen",
		description: "De huisregels voor het forum en Vraag & aanbod op Ondernemen in de Kempen.",
		url: `${SITE_URL}/hulp/community-richtlijnen`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
	},
};

export default async function CommunityRichtlijnenPage() {
	await trackPageView("/hulp/community-richtlijnen");

	return (
		<article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<header>
				<p className="text-sm font-medium uppercase tracking-wide text-[#0C7ABF]">Huisregels</p>
				<h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
					Community-richtlijnen
				</h1>
				<p className="mt-4 text-base leading-relaxed text-gray-700">
					Dit zijn de huisregels voor het forum en voor Vraag &amp; aanbod op Ondernemen in de
					Kempen. Kort gehouden. Een uitgebreide handleiding over hoe alles werkt lees je in{" "}
					<Link
						href="/kennisbank/community-en-vraag-en-aanbod-volledige-gids"
						className="font-medium text-[#0C7ABF] underline underline-offset-2"
					>
						de volledige gids
					</Link>
					.
				</p>
			</header>

			<section className="mt-10 space-y-8 text-gray-800">
				<div>
					<h2 className="text-xl font-semibold text-gray-900">1. Wees herkenbaar</h2>
					<p className="mt-2 leading-relaxed">
						Je post onder je eigen bedrijfsnaam, niet onder een alias. Een Kempisch forum staat of
						valt bij wederzijdse herkenning. De anonieme-vragen-categorie is het enige
						uitzonderingsvenster — en die is pas vanaf v1.1 beschikbaar.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">
						2. Zeg het zoals je het zou zeggen aan de bar
					</h2>
					<p className="mt-2 leading-relaxed">
						Direct, inhoudelijk, met humor als dat past. Maar niet op de man. Als je iets schrijft
						dat je niet face-to-face zou zeggen, is het hier ook niet op zijn plek. Dat geldt voor
						zowel kritiek als uitbundige promotie.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">3. Geen afrekencultuur</h2>
					<p className="mt-2 leading-relaxed">
						Negatieve campagnes tegen collega-ondernemers, publieke call-outs zonder wederhoor, en
						stelselmatige negatieve reviewbommen zijn niet gewenst. Een concrete slechte ervaring
						mag je uiteraard delen — mét feiten, datum en de mogelijkheid voor de andere partij om
						te reageren.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">4. Geen spam, geen affiliates</h2>
					<p className="mt-2 leading-relaxed">
						Je mag je eigen werk delen, dat is geen spam. Wat wel spam is: vijf plaatsingen per week
						voor hetzelfde product, affiliate-links zonder uitleg, copy-paste-promoties in meerdere
						categorieën tegelijk, of externe mail-lijsten werven vanuit je posts.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">5. Respecteer privacy</h2>
					<p className="mt-2 leading-relaxed">
						Post geen persoonsgegevens van anderen zonder hun toestemming. Geen foto&apos;s,
						telefoonnummers of adressen die niet al openbaar zijn. Als je een ervaring met een klant
						deelt, pseudonimiseer je detail dat iemand aanwijsbaar maakt.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">6. Lokaal en zakelijk</h2>
					<p className="mt-2 leading-relaxed">
						De Kempen is het anker. Breed-maatschappelijke debatten die geen raakvlak hebben met
						ondernemen in deze regio passen hier niet. Er zijn andere plekken voor politiek, religie
						of sportuitslagen. Wij houden het bij het werk.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">
						7. Correcte en eerlijke plaatsingen
					</h2>
					<p className="mt-2 leading-relaxed">
						In Vraag &amp; aanbod is wat je plaatst ook wat je aanbiedt. Prijzen kloppen,
						foto&apos;s zijn van het product zelf, beschikbaarheid is reëel. Verkoopt iets niet
						meer? Sluit de plaatsing of zet hem op &quot;gereserveerd&quot;. Misleidende plaatsingen
						worden zonder waarschuwing verwijderd.
					</p>
				</div>

				<div>
					<h2 className="text-xl font-semibold text-gray-900">
						8. Geen juridisch, medisch of financieel advies als waarheid
					</h2>
					<p className="mt-2 leading-relaxed">
						Meningen en ervaringen delen mag, graag zelfs. Maar presenteer geen juridische, medische
						of fiscale uitspraken als vaststaand feit, zeker niet aan een vragensteller die erop
						lijkt te vertrouwen. Verwijs naar een professional waar nodig. De BTW-helpdesk-categorie
						hopen we zelf actief te bemannen met fiscalisten aan beide kanten van de grens.
					</p>
				</div>
			</section>

			<section className="mt-12 rounded-xl border border-[#E8D5B7]/60 bg-[#FDF8F3] p-6">
				<h2 className="text-lg font-semibold text-gray-900">Hoe handhaven we dit?</h2>
				<p className="mt-3 text-sm leading-relaxed text-gray-700">
					Rapporteren kan via de drieklik-knop onder elke post. Moderatie gebeurt menselijk, niet
					door filters. Elke actie is zichtbaar in de{" "}
					<Link
						href="/community/moderatie-log"
						className="font-medium text-[#0C7ABF] underline underline-offset-2"
					>
						publieke moderatie-log
					</Link>
					. Moderatoren kunnen posts verbergen, threads sluiten, of in uitzonderlijke gevallen een
					account tijdelijk op pauze zetten. Volhardend grensoverschrijdend gedrag leidt tot
					verwijdering uit de community, met uitleg en de mogelijkheid in beroep te gaan via{" "}
					<Link href="/contact" className="font-medium text-[#0C7ABF] underline underline-offset-2">
						het contactformulier
					</Link>
					.
				</p>
			</section>

			<section className="mt-8 rounded-xl border border-gray-200 bg-white p-6">
				<h2 className="text-lg font-semibold text-gray-900">Zie ook</h2>
				<ul className="mt-3 space-y-2 text-sm">
					<li>
						<Link
							href="/kennisbank/community-en-vraag-en-aanbod-volledige-gids"
							className="font-medium text-[#0C7ABF] underline underline-offset-2"
						>
							De volledige gids over community en Vraag &amp; aanbod
						</Link>
					</li>
					<li>
						<Link
							href="/community/moderatie-log"
							className="font-medium text-[#0C7ABF] underline underline-offset-2"
						>
							Publieke moderatie-log
						</Link>
					</li>
					<li>
						<Link
							href="/privacy"
							className="font-medium text-[#0C7ABF] underline underline-offset-2"
						>
							Privacybeleid
						</Link>
					</li>
					<li>
						<Link
							href="/voorwaarden"
							className="font-medium text-[#0C7ABF] underline underline-offset-2"
						>
							Algemene voorwaarden
						</Link>
					</li>
				</ul>
			</section>
		</article>
	);
}
