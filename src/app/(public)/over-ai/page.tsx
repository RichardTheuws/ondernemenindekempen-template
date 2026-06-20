import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

const description =
	"Open uitleg over hoe Ondernemen in de Kempen AI gebruikt: welke tools, wat ze doen, hoe we kwaliteit bewaken en hoe je altijd een mens bereikt.";

export const metadata: Metadata = {
	title: "Zo gebruiken we AI op deze site",
	description,
	alternates: { canonical: "/over-ai" },
	openGraph: {
		title: "Zo gebruiken we AI — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/over-ai`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
	},
	twitter: {
		card: "summary",
		title: "Zo gebruiken we AI — Ondernemen in de Kempen",
		description,
	},
};

const tools: Array<{
	name: string;
	logo: string;
	role: string;
	provider: string;
	providerUrl: string;
}> = [
	{
		name: "Claude (Anthropic)",
		logo: "/uploads/ai-logos/claude.svg",
		role: "Schrijft mee aan artikelen in de kennisbank, helpt bij het beantwoorden van berichten en e-mails en denkt mee over de opbouw van de site.",
		provider: "Anthropic",
		providerUrl: "https://www.anthropic.com",
	},
	{
		name: "Claude Code",
		logo: "/uploads/ai-logos/claude-code.svg",
		role: "Bouwt samen met Richard de code van deze site. Elke feature wordt eerst ontworpen, daarna door Claude Code geïmplementeerd en door Richard gereviewd.",
		provider: "Anthropic",
		providerUrl: "https://docs.claude.com/en/docs/claude-code/overview",
	},
	{
		name: "fal.ai (FLUX Pro 1.1)",
		logo: "/uploads/ai-logos/fal-ai.png",
		role: "Genereert de warme, schilderachtige illustraties bij artikelen, nieuws en pagina's. Geen stockfoto's en ook geen platte AI-look: elke afbeelding volgt onze eigen stijlgids.",
		provider: "fal.ai / Black Forest Labs",
		providerUrl: "https://fal.ai",
	},
];

export default async function OverAIPage() {
	await trackPageView("/over-ai");

	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<div className="flex items-center gap-2 text-sm text-gray-500">
				<span aria-hidden="true">🤖</span>
				<span>Over AI</span>
			</div>
			<h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
				Zo gebruiken we AI op deze site
			</h1>
			<p className="mt-4 text-lg text-gray-700">
				Eerlijk is eerlijk: Ondernemen in de Kempen wordt voor een groot deel gemaakt met AI. Deze
				pagina legt open uit wat dat betekent, waar AI wel en niet bij betrokken is, en hoe jij
				altijd een mens kunt bereiken.
			</p>

			<div className="mt-10 space-y-10 text-gray-700">
				{/* Wat */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Waar gebruiken we AI voor?</h2>
					<p className="mt-3">
						Ondernemen in de Kempen is een gratis bedrijvengids voor de Kempen. Het wordt gebouwd
						door één ondernemer, in zijn eigen tijd, zonder verdienmodel. Dat dit toch kan groeien
						tot een platform met duizenden bedrijven, een kennisbank, nieuws en evenementen, komt
						door slim gebruik van moderne AI.
					</p>
					<p className="mt-3">Concreet gebruiken we AI bij:</p>
					<ul className="mt-3 list-disc space-y-2 pl-6">
						<li>
							<strong>Artikelen in de kennisbank.</strong> Vrijwel alle artikelen zijn geschreven
							samen met Claude, op basis van onze eigen onderwerp-keuzes en redactionele lijn.
							Claude controleert feiten tegen de bronnen die we aanwijzen. Richard bepaalt de koers
							en leest steekproefsgewijs mee, maar niet elk artikel woord voor woord — dat zou de
							schaal waarop we publiceren onmogelijk maken. Er blijft dus een risico dat details
							onjuist zijn. Zie je iets wat niet klopt? Gebruik de feedback-knop.
						</li>
						<li>
							<strong>Afbeeldingen.</strong> De meeste illustraties op deze site zijn AI-gegenereerd
							via fal.ai (FLUX Pro 1.1), op basis van een eigen stijlgids: warm, schilderachtig,
							regionaal. Geen generieke stockfoto's.
						</li>
						<li>
							<strong>Code en features.</strong> Deze site is gebouwd met{" "}
							<Link
								href="/kennisbank/de-motor-achter-ondernemen-in-de-kempen"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Claude Code
							</Link>
							. Van de zoekfunctie tot de inbox, van het aanmeldformulier tot de nieuwsbrief — de
							code wordt samen met AI geschreven en door Richard getest en gereviewd.
						</li>
						<li>
							<strong>Beantwoorden van berichten en e-mails.</strong> Inbound berichten komen binnen
							via onze inbox en via e-mail. Antwoorden worden vaak met AI-hulp opgesteld, maar
							altijd gelezen, aangepast en verzonden door Richard persoonlijk. Geen "bot" die
							ongezien antwoordt.
						</li>
						<li>
							<strong>Matching en zoeksuggesties.</strong> Welke bedrijven we onder een artikel
							laten zien en hoe de zoekfunctie werkt is voor een groot deel algoritmisch, deels met
							AI ondersteund.
						</li>
					</ul>
				</section>

				{/* Waarom */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Waarom doen we dat?</h2>
					<p className="mt-3">
						Omdat het anders niet kan. Een gratis, non-profit platform met deze omvang bouwen en
						onderhouden kost normaal een team van ontwikkelaars, redacteuren en fotografen. Die
						keuze hebben we bewust niet gemaakt, omdat het platform dan niet gratis kan blijven.
					</p>
					<p className="mt-3">
						Met AI als versterker kan één ondernemer iets bouwen dat vroeger alleen voor grote
						organisaties weggelegd was. Dat scheelt tijd, geld, en vooral: het maakt mogelijk dat we
						dit platform voor iedereen in de Kempen gratis houden — voor altijd.
					</p>
					<p className="mt-3 text-sm text-gray-600">
						Achtergrond: waarom Richard dit überhaupt bouwt en hoe zijn eigen leerprojecten
						doorwerken in zijn commerciële werk —{" "}
						<Link
							href="/kennisbank/leren-door-bouwen-waarom-ik-dit-platform-bouw"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							lees het essay
						</Link>
						.
					</p>
				</section>

				{/* Wie */}
				<section className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-6">
					<h2 className="text-xl font-semibold text-gray-900">Wie is verantwoordelijk?</h2>
					<p className="mt-3">
						<strong>Richard Theuws</strong>, vanuit{" "}
						<a
							href="https://theuws.com"
							target="_blank"
							rel="noopener noreferrer"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							Theuws Consulting
						</a>
						. Hij bouwt het platform, schrijft samen met AI de artikelen, genereert de beelden,
						leest elk bericht en e-mail die binnenkomt, en is persoonlijk aanspreekbaar op alles wat
						hier gebeurt. Dit is geen anoniem platform — er zit altijd een mens achter.
					</p>
					<p className="mt-3 text-sm text-gray-600">
						Meer over Richard:{" "}
						<Link
							href="/over-ons#over-richard"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							lees het verhaal
						</Link>{" "}
						of{" "}
						<a
							href="https://theuws.com/strategie/wie-ik-ben/"
							target="_blank"
							rel="noopener noreferrer"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							theuws.com
						</a>
						.
					</p>
				</section>

				{/* Welke AI */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Welke AI-tools gebruiken we?</h2>
					<p className="mt-3">
						Geen mysterieuze "zwarte dozen". Hieronder staat precies welke tools we gebruiken en
						waarvoor.
					</p>
					<ul className="mt-6 space-y-4">
						{tools.map((tool) => (
							<li
								key={tool.name}
								className="flex gap-4 rounded-lg border border-gray-200 bg-white p-4"
							>
								<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-gray-50 p-2">
									<Image
										src={tool.logo}
										alt=""
										width={32}
										height={32}
										className="h-8 w-8 object-contain"
									/>
								</div>
								<div>
									<p className="font-semibold text-gray-900">{tool.name}</p>
									<p className="mt-1 text-sm text-gray-700">{tool.role}</p>
									<p className="mt-1 text-xs text-gray-500">
										Leverancier:{" "}
										<a
											href={tool.providerUrl}
											target="_blank"
											rel="noopener noreferrer"
											className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
										>
											{tool.provider}
										</a>
									</p>
								</div>
							</li>
						))}
					</ul>
					<p className="mt-4 text-sm text-gray-600">
						Wil je de volledige technische stack zien — van Next.js tot Cloudflare? Lees het
						kennisbank-artikel{" "}
						<Link
							href="/kennisbank/de-motor-achter-ondernemen-in-de-kempen"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							De motor achter Ondernemen in de Kempen
						</Link>
						.
					</p>
				</section>

				{/* Hoe kwaliteit */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Hoe bewaken we de kwaliteit?</h2>
					<p className="mt-3">
						AI maakt fouten. Het kan dingen verzinnen (hallucineren), bevooroordeeld zijn, of een
						verkeerde toon aanslaan. We gebruiken meerdere vangnetten — maar we moeten eerlijk zijn
						dat geen enkel vangnet perfect is. Er blijft altijd een restrisico dat een feit of
						nuance niet klopt.
					</p>
					<ul className="mt-3 list-disc space-y-2 pl-6">
						<li>
							<strong>Artikelen</strong> worden door Claude zelf nagekeken op feiten en tegen de
							door ons aangewezen bronnen gecontroleerd. Richard bepaalt de onderwerpen en leest
							steekproefsgewijs mee; een artikel-voor-artikel handmatige feitencheck zit niet in
							onze capaciteit. Wie iets vindt wat niet klopt, horen we graag.
						</li>
						<li>
							<strong>Beelden</strong> worden visueel beoordeeld en afgekeurd als ze niet kloppen of
							een verkeerde sfeer uitstralen. Er is een eigen stijlgids om generieke AI-beelden te
							vermijden.
						</li>
						<li>
							<strong>Code</strong> wordt getest in een ontwikkelomgeving, automatisch met tests
							geverifieerd, en pas daarna live gezet.
						</li>
						<li>
							<strong>Berichten en e-mails</strong> worden voor verzending altijd door Richard
							gelezen. Een concept van AI komt nooit zonder menselijke tussenkomst bij jou terecht.
						</li>
						<li>
							<strong>Fouten melden</strong> kan altijd met de feedback-knop rechtsonder op elke
							pagina, of via{" "}
							<Link
								href="/contact"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								het contactformulier
							</Link>
							. Gemelde fouten worden zo snel mogelijk hersteld.
						</li>
					</ul>
				</section>

				{/* Jouw data */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Wat gebeurt er met jouw gegevens?</h2>
					<p className="mt-3">
						We zijn een non-profit bedrijvengids. Jouw gegevens worden{" "}
						<strong>niet verkocht</strong> en niet gedeeld met derden voor commerciële doeleinden.
						Over AI specifiek:
					</p>
					<ul className="mt-3 list-disc space-y-2 pl-6">
						<li>
							Berichten die je via onze inbox of via e-mail stuurt, kunnen aan een AI-model worden
							getoond om te helpen bij het formuleren van een antwoord. Dat gebeurt uitsluitend om
							Richard efficiënt te laten reageren — niet om jouw gegevens te trainen of verder te
							verwerken.
						</li>
						<li>
							Wij gebruiken Claude (Anthropic) en fal.ai. Deze leveranciers geven aan{" "}
							<strong>klantgegevens niet te gebruiken voor het trainen van hun modellen</strong>{" "}
							(standaard API-gebruik, niet de consumenten-chat). Hun actuele beleid vind je op{" "}
							<a
								href="https://www.anthropic.com/legal/privacy"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								anthropic.com/legal/privacy
							</a>{" "}
							en{" "}
							<a
								href="https://fal.ai/privacy"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								fal.ai/privacy
							</a>
							.
						</li>
						<li>
							Publieke bedrijfsgegevens (naam, adres, beschrijving, categorie) kunnen in AI-prompts
							worden gebruikt om bijvoorbeeld matches tussen artikelen en bedrijven te bepalen.
						</li>
						<li>
							We sturen{" "}
							<strong>geen wachtwoorden, geen financiële gegevens en geen interne data</strong> naar
							AI-diensten.
						</li>
					</ul>
					<p className="mt-3 text-sm text-gray-600">
						Meer over wat we verzamelen en waarom:{" "}
						<Link
							href="/privacy"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							ons privacybeleid
						</Link>
						.
					</p>
				</section>

				{/* Menselijk contact */}
				<section className="rounded-lg border border-gray-200 bg-white p-6">
					<h2 className="text-xl font-semibold text-gray-900">Hoe bereik je een mens?</h2>
					<p className="mt-3">Heel simpel. Je praat altijd met Richard, via:</p>
					<ul className="mt-3 list-disc space-y-2 pl-6">
						<li>
							<strong>E-mail:</strong>{" "}
							<a
								href="mailto:info@ondernemenindekempen.nl"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								info@ondernemenindekempen.nl
							</a>{" "}
							— wordt persoonlijk gelezen en beantwoord.
						</li>
						<li>
							<strong>Inbox:</strong>{" "}
							<Link
								href="/profiel/berichten/nieuw?admin=true"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								stuur een bericht
							</Link>{" "}
							via onze eigen inbox (aanmelden vereist).
						</li>
						<li>
							<strong>Contactpagina:</strong>{" "}
							<Link
								href="/contact"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								alle contactopties
							</Link>{" "}
							op één plek.
						</li>
						<li>
							<strong>Feedback-knop</strong> rechtsonder op elke pagina — voor bugs, suggesties of
							korte vragen.
						</li>
					</ul>
					<p className="mt-3 text-sm text-gray-600">
						Er is geen chatbot die je opvangt of in een wachtrij zet. Antwoord komt soms binnen het
						uur, soms pas de volgende werkdag — altijd van een mens.
					</p>
				</section>

				{/* Credits */}
				<section>
					<h2 className="text-xl font-semibold text-gray-900">Credits en dank</h2>
					<p className="mt-3">
						Een platform als dit bestaat niet in een vacuüm. Dank aan de mensen en organisaties die
						dit mogelijk maken:
					</p>
					<ul className="mt-3 list-disc space-y-1 pl-6 text-sm">
						<li>
							<a
								href="https://www.anthropic.com"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Anthropic
							</a>{" "}
							— voor Claude en Claude Code.
						</li>
						<li>
							<a
								href="https://fal.ai"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								fal.ai
							</a>{" "}
							en{" "}
							<a
								href="https://blackforestlabs.ai"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Black Forest Labs
							</a>{" "}
							— voor FLUX Pro 1.1 beeldgeneratie.
						</li>
						<li>
							De open-source gemeenschap achter Next.js, Tailwind, SQLite, Drizzle, Docker,
							Cloudflare en vele anderen.
						</li>
						<li>
							<strong>Jij, als Kempische ondernemer of inwoner</strong> — dit platform bestaat omdat
							het iets betekent voor de regio.
						</li>
					</ul>
				</section>

				{/* Ontwikkeling link */}
				<section>
					<p className="text-sm text-gray-600">
						Benieuwd hoe deze site zich ontwikkelt? We houden wijzigingen openbaar bij op de{" "}
						<Link
							href="/ontwikkeling"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							ontwikkelingspagina
						</Link>
						— per release in begrijpelijke taal, met labels voor features, verbeteringen en fixes.
					</p>
				</section>

				{/* CTA */}
				<section className="rounded-lg border border-gray-200 bg-gray-50 p-6">
					<h2 className="text-lg font-semibold text-gray-900">Nog een vraag?</h2>
					<p className="mt-2 text-sm">
						We staan open voor kritische vragen over hoe we AI inzetten. Stuur een bericht of mail —
						we nemen het serieus.
					</p>
					<div className="mt-4 flex flex-wrap gap-3">
						<Link
							href="/contact"
							className="inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A6AA8]"
						>
							Contact opnemen
						</Link>
						<Link
							href="/privacy"
							className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
						>
							Privacybeleid lezen
						</Link>
					</div>
				</section>
			</div>
		</div>
	);
}
