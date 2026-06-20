import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

const description =
	"Privacybeleid van Ondernemen in de Kempen — welke gegevens we verwerken, waarom, hoe lang we ze bewaren, met wie we ze delen en welke rechten u heeft.";

export const metadata: Metadata = {
	title: "Privacybeleid",
	description,
	alternates: { canonical: "/privacy" },
	openGraph: {
		title: "Privacybeleid — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/privacy`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
	},
	twitter: {
		card: "summary",
		title: "Privacybeleid — Ondernemen in de Kempen",
		description,
	},
};

export default async function PrivacyPage() {
	await trackPageView("/privacy");
	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Privacybeleid</h1>
			<p className="mt-4 text-sm text-gray-500">Laatst bijgewerkt: mei 2026</p>

			<p className="mt-6 text-gray-700">
				Ondernemen in de Kempen is een gratis, non-profit bedrijvengids. We gaan zorgvuldig om met
				persoonsgegevens en verwerken niet meer dan nodig is. Dit beleid legt per onderdeel uit
				welke gegevens we verwerken, waarom, hoe lang we ze bewaren en welke rechten u heeft.
			</p>

			<div className="mt-8 space-y-10 text-gray-700">
				{/* 1. Verwerkingsverantwoordelijke */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">1. Verwerkingsverantwoordelijke</h2>
					<p className="mt-2">De verwerkingsverantwoordelijke voor Ondernemen in de Kempen is:</p>
					<div className="mt-3 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm">
						<p className="font-medium text-gray-900">Theuws Consulting</p>
						<p className="mt-1">Bèrschotten 15</p>
						<p>5531 NW Bladel</p>
						<p className="mt-2">KvK: 71820132</p>
						<p className="mt-2">
							E-mail:{" "}
							<a
								href="mailto:privacy@ondernemenindekempen.nl"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								privacy@ondernemenindekempen.nl
							</a>
						</p>
					</div>
					<p className="mt-3 text-sm">
						Voor privacy-vragen en verzoeken kunt u het bovenstaande e-mailadres gebruiken. Wij
						reageren binnen één maand op uw verzoek (art. 12 AVG).
					</p>
				</section>

				{/* 2. Welke gegevens */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">
						2. Welke persoonsgegevens verwerken wij
					</h2>
					<p className="mt-2">Afhankelijk van hoe u de site gebruikt, verwerken wij:</p>

					<h3 className="mt-4 font-medium text-gray-900">Bedrijfsgegevens uit openbare bronnen</h3>
					<ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
						<li>
							Bedrijfsnaam, KvK-nummer, vestigingsadres, SBI-codes en rechtsvorm (via KvK Open Data
							en OpenKVK voor Nederlandse bedrijven, KBO Open Data voor Belgische)
						</li>
						<li>
							Websiteadres, telefoonnummer en e-mailadres — indien door het bedrijf publiek gemaakt
						</li>
					</ul>
					<p className="mt-2 text-sm text-gray-600">
						Voor eenmanszaken kunnen deze bedrijfsgegevens tevens persoonsgegevens zijn (bijv. het
						huisadres). U kunt altijd bezwaar maken tegen vermelding — zie sectie 9.
					</p>

					<h3 className="mt-4 font-medium text-gray-900">
						Bij zelf aanmelden of profiel in beheer nemen
					</h3>
					<ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
						<li>Naam en e-mailadres van de contactpersoon</li>
						<li>Telefoonnummer (optioneel)</li>
						<li>Zelf aangeleverde bedrijfsbeschrijving, logo en afbeeldingen</li>
						<li>Wachtwoord (als scrypt-hash opgeslagen — wij kunnen dit niet teruglezen)</li>
					</ul>

					<h3 className="mt-4 font-medium text-gray-900">
						Bij contact via inbox, berichten of feedback
					</h3>
					<ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
						<li>De inhoud van uw bericht en het gesprek</li>
						<li>E-mailadres (als u dat opgeeft bij een rapport of feedback)</li>
					</ul>

					<h3 className="mt-4 font-medium text-gray-900">Bij gebruik van de site</h3>
					<ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
						<li>
							<strong>Analytics (eigen):</strong> paginabezoeken en zoektermen. IP-adres, user-agent
							en datum worden samen gehasht (SHA-256) tot een sessie-identifier die niet terug te
							herleiden is naar het oorspronkelijke IP. Wij slaan geen ruwe IP-adressen op.
						</li>
						<li>
							<strong>Rate limiting en beveiliging:</strong> tijdelijk IP-adres voor het tegenhouden
							van misbruik (in-memory, vluchtig; niet langdurig opgeslagen).
						</li>
						<li>
							<strong>Sessiecookie:</strong> alleen als u inlogt op uw profiel of het
							admin-gedeelte. Bevat een willekeurig sessietoken; geen persoonsgegevens.
						</li>
					</ul>

					<h3 className="mt-4 font-medium text-gray-900">Bij koppelen van Telegram (optioneel)</h3>
					<ul className="mt-2 list-disc space-y-1 pl-6 text-sm">
						<li>Uw Telegram chat-ID en (indien ingesteld) uw Telegram-gebruikersnaam</li>
					</ul>
				</section>

				{/* 3. Doel + rechtsgrondslag */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">3. Doelen en rechtsgrondslagen</h2>
					<p className="mt-2">
						Voor elke verwerking hebben wij een grondslag op basis van de Algemene Verordening
						Gegevensbescherming (AVG):
					</p>
					<div className="mt-4 overflow-x-auto">
						<table className="w-full min-w-[640px] border-collapse text-sm">
							<thead>
								<tr className="border-b border-gray-300 text-left text-xs uppercase tracking-wide text-gray-600">
									<th className="py-2 pr-4 font-medium">Verwerking</th>
									<th className="py-2 pr-4 font-medium">Doel</th>
									<th className="py-2 pr-0 font-medium">Grondslag (AVG)</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-200">
								<tr>
									<td className="py-3 pr-4 align-top">
										Bedrijfsprofielen uit openbare bronnen tonen
									</td>
									<td className="py-3 pr-4 align-top">
										Een overzichtelijke gids van regionale bedrijven bieden
									</td>
									<td className="py-3 pr-0 align-top">
										Gerechtvaardigd belang (art. 6 lid 1 sub f)
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Zelf aanmelden en profiel beheren</td>
									<td className="py-3 pr-4 align-top">Uitvoering van de aangeboden dienst</td>
									<td className="py-3 pr-0 align-top">
										Uitvoering overeenkomst (art. 6 lid 1 sub b)
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Nieuwsbrief versturen</td>
									<td className="py-3 pr-4 align-top">Abonnee informeren over updates</td>
									<td className="py-3 pr-0 align-top">
										Toestemming (art. 6 lid 1 sub a) — dubbele opt-in
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Berichten tussen gebruikers en admin</td>
									<td className="py-3 pr-4 align-top">
										Functioneren van de ingebouwde berichtenbox
									</td>
									<td className="py-3 pr-0 align-top">
										Uitvoering overeenkomst (art. 6 lid 1 sub b)
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Telegram-koppeling</td>
									<td className="py-3 pr-4 align-top">Meldingen sturen aan opt-in gebruikers</td>
									<td className="py-3 pr-0 align-top">Toestemming (art. 6 lid 1 sub a)</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Analytics (eigen, hash-based)</td>
									<td className="py-3 pr-4 align-top">
										Inzicht in wat bezoekers zoeken, geen individuele profilering
									</td>
									<td className="py-3 pr-0 align-top">
										Gerechtvaardigd belang (art. 6 lid 1 sub f)
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Rate limiting en misbruikbescherming</td>
									<td className="py-3 pr-4 align-top">
										Beveiliging van de site en zijn gebruikers
									</td>
									<td className="py-3 pr-0 align-top">
										Gerechtvaardigd belang (art. 6 lid 1 sub f)
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Rapporten en feedback-knop</td>
									<td className="py-3 pr-4 align-top">Fouten en misbruik afhandelen</td>
									<td className="py-3 pr-0 align-top">
										Gerechtvaardigd belang (art. 6 lid 1 sub f)
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</section>

				{/* 4. Met wie delen wij gegevens */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">
						4. Met wie delen wij gegevens (verwerkers)
					</h2>
					<p className="mt-2">
						Voor het functioneren van de site zetten wij enkele externe leveranciers in. Met hen
						zijn de vereiste verwerkersovereenkomsten gesloten of de door de leverancier aangeboden
						standaardvoorwaarden geaccepteerd.
					</p>
					<ul className="mt-3 list-disc space-y-2 pl-6 text-sm">
						<li>
							<strong>Amazon Web Services — SES</strong> (e-mailverzending, EU-regio). Verwerkt:
							uitgaande e-mailadressen en berichtinhoud.
						</li>
						<li>
							<strong>Cloudflare</strong> (tunnel, DNS en inkomende e-mail via Cloudflare Email
							Worker). Verwerkt: IP-adressen van bezoekers (alleen vluchtig, voor routing) en
							inkomende e-mail.
						</li>
						<li>
							<strong>Telegram (Telegram Messenger LLP)</strong>. Verwerkt: Telegram chat-ID van
							gebruikers die vrijwillig gekoppeld hebben, plus berichtinhoud van notificaties.
						</li>
						<li>
							<strong>fal.ai / Black Forest Labs</strong> (afbeeldingsgeneratie, FLUX Pro 1.1).
							Ontvangt: tekstprompts die door ons worden samengesteld. Geen persoonsgegevens van
							bezoekers.
						</li>
						<li>
							<strong>Anthropic (Claude)</strong> (AI-assistentie bij artikelen, code en e-mail).
							Ontvangt: door ons zelf aangeleverde prompts en teksten. Geen persoonsgegevens van
							bezoekers tenzij u zelf een bericht stuurt dat wij vervolgens met AI-hulp
							beantwoorden.
						</li>
						<li>
							<strong>Server-mini (eigen fysieke server)</strong>. Alle productie-data (database,
							uploads) draait op eigen hardware in Nederland.
						</li>
					</ul>
					<p className="mt-3 text-sm">
						Wij verkopen uw gegevens niet, delen ze niet met adverteerders en gebruiken ze niet voor
						advertentieprofilering.
					</p>
				</section>

				{/* 5. Doorgifte buiten de EER */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">5. Doorgifte buiten de EER</h2>
					<p className="mt-2">
						Een aantal leveranciers is gevestigd buiten de Europese Economische Ruimte (EER) of
						heeft moederbedrijven daarbuiten:
					</p>
					<ul className="mt-3 list-disc space-y-2 pl-6 text-sm">
						<li>
							<strong>Cloudflare (Verenigde Staten, met EU-points-of-presence)</strong> — Cloudflare
							is eveneens DPF-gecertificeerd. Voor EU-bezoekers wordt het verkeer binnen de EU
							gerouteerd.
						</li>
						<li>
							<strong>Amazon Web Services (EU-regio)</strong> — AWS-diensten draaien in de EU
							(eu-west), doorgifte is in principe binnen de EER. AWS is eveneens DPF-gecertificeerd
							voor aanvullende scenario's.
						</li>
						<li>
							<strong>Anthropic (Verenigde Staten)</strong> — AI-verzoeken kunnen in de VS worden
							verwerkt. Anthropic is DPF-gecertificeerd. De inhoud die wij met Claude delen is door
							ons zelf aangeleverd en wordt nooit automatisch vanuit gebruikerberichten
							doorgestuurd.
						</li>
						<li>
							<strong>fal.ai / Black Forest Labs (Verenigde Staten / Duitsland)</strong> — alleen
							inhoud die wij zelf aanleveren (prompts, geen persoonsgegevens).
						</li>
						<li>
							<strong>Telegram (Verenigde Arabische Emiraten)</strong> — Telegram staat buiten de
							EER en valt niet onder het DPF. De koppeling is vrijwillig en opt-in; alleen de
							gegevens die u zelf via Telegram uitwisselt worden door Telegram verwerkt volgens hun
							eigen voorwaarden.
						</li>
					</ul>
					<p className="mt-3 text-sm">
						Voor doorgiftes naar de Verenigde Staten baseren wij ons in eerste instantie op het DPF.
						Waar dit niet van toepassing is, vertrouwen wij op de door de leverancier gehanteerde
						standaardcontractbepalingen (SCC's).
					</p>
				</section>

				{/* 6. Bewaartermijnen */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">6. Bewaartermijnen</h2>
					<p className="mt-2">
						Wij bewaren persoonsgegevens niet langer dan nodig is voor het doel waarvoor ze zijn
						verzameld. Concrete termijnen:
					</p>
					<div className="mt-4 overflow-x-auto">
						<table className="w-full min-w-[520px] border-collapse text-sm">
							<thead>
								<tr className="border-b border-gray-300 text-left text-xs uppercase tracking-wide text-gray-600">
									<th className="py-2 pr-4 font-medium">Categorie</th>
									<th className="py-2 pr-0 font-medium">Bewaartermijn</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-200">
								<tr>
									<td className="py-3 pr-4 align-top">Actief bedrijfsprofiel</td>
									<td className="py-3 pr-0 align-top">
										Zolang het bedrijf actief is of tot u verwijdering verzoekt
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Profielaccount (inloggegevens)</td>
									<td className="py-3 pr-0 align-top">
										Zolang het account actief is of tot u verwijdering verzoekt
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Gesprekken en inbox-berichten</td>
									<td className="py-3 pr-0 align-top">1 jaar na het laatste bericht</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Feedback (afgehandeld)</td>
									<td className="py-3 pr-0 align-top">6 maanden</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Business reports (afgehandeld)</td>
									<td className="py-3 pr-0 align-top">6 maanden</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Inloggegevens-pogingen (admin + profiel)</td>
									<td className="py-3 pr-0 align-top">90 dagen</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Profielsessies</td>
									<td className="py-3 pr-0 align-top">
										Actief: 24 uur. Inactief: automatisch opgeruimd na 90 dagen
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Wachtwoord-reset-codes</td>
									<td className="py-3 pr-0 align-top">7 dagen</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Magic claim-tokens (voor profielovername)</td>
									<td className="py-3 pr-0 align-top">30 dagen</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Telegram-link-tokens</td>
									<td className="py-3 pr-0 align-top">
										Verlopen direct; gebruikt: 7 dagen voor audit
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Eigen analytics (gehashte sessies)</td>
									<td className="py-3 pr-0 align-top">
										90 dagen voor paginabezoeken, 180 dagen voor geaggregeerde statistieken
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Web Vitals (paginasnelheid-metingen)</td>
									<td className="py-3 pr-0 align-top">
										7 dagen ruwe metingen, 90 dagen geaggregeerd per route-type. Bevat geen
										persoonsgegevens — alleen tijdseenheden (ms) en route-type.
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top">Nieuwsbrief-abonnees</td>
									<td className="py-3 pr-0 align-top">
										Zolang abonnee actief is; na afmelding binnen 30 dagen verwijderd
									</td>
								</tr>
							</tbody>
						</table>
					</div>
					<p className="mt-3 text-sm text-gray-600">
						Wij hebben automatische opschoonscripts draaien die deze termijnen afdwingen.
						Openstaande (niet-afgehandelde) rapporten en feedback worden niet verwijderd totdat ze
						afgehandeld zijn.
					</p>
				</section>

				{/* 7. Beveiliging */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">7. Beveiliging</h2>
					<p className="mt-2">
						Wij hebben passende technische en organisatorische maatregelen genomen om
						persoonsgegevens te beschermen tegen verlies, misbruik en onbevoegde toegang (art. 32
						AVG):
					</p>
					<ul className="mt-3 list-disc space-y-1 pl-6 text-sm">
						<li>HTTPS (TLS) op de gehele site, inclusief admin- en profiel-gedeelte</li>
						<li>
							Wachtwoorden opgeslagen als scrypt-hash; sessietokens met SHA-256 gehasht in de
							database
						</li>
						<li>
							Rate limiting op inlogpogingen (5 per 15 minuten), berichten, rapporten en feedback —
							om geautomatiseerd misbruik tegen te gaan
						</li>
						<li>CSRF-bescherming via Origin-controle op alle POST-formulieren</li>
						<li>
							Magic-bytes-validatie op geüploade afbeeldingen + automatische conversie naar WebP om
							uitvoerbare bestanden tegen te houden
						</li>
						<li>DKIM, SPF en DMARC op uitgaande e-mail</li>
						<li>Periodieke back-ups van de database en uploads</li>
						<li>
							Minimale toegang: de eigenaar is de enige die structureel toegang heeft tot het
							admin-gedeelte en de server
						</li>
					</ul>
				</section>

				{/* 8. Cookies en analytics */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">8. Cookies en analytics</h2>

					<h3 className="mt-3 font-medium text-gray-900">Functionele cookies</h3>
					<p className="mt-1 text-sm">
						Als u inlogt op een profielaccount of het admin-gedeelte, plaatsen wij één functionele
						cookie per gedeelte (
						<code className="rounded bg-gray-100 px-1 py-0.5 text-xs">profile_session</code>,{" "}
						<code className="rounded bg-gray-100 px-1 py-0.5 text-xs">admin_session</code>). Deze
						bevat een willekeurig sessietoken en verloopt bij uitloggen of na 24 uur (profiel) /
						beperkte duur (admin). Zonder deze cookie kunt u niet ingelogd blijven.
					</p>

					<h3 className="mt-4 font-medium text-gray-900">
						Eigen analytics (hash-based, server-side)
					</h3>
					<p className="mt-1 text-sm">
						Op alle publieke pagina's meten wij paginabezoeken en zoekopdrachten. IP-adres,
						user-agent en datum worden server-side samen gehasht (SHA-256) tot een sessie-identifier
						die dagelijks rouleert. Wij slaan geen ruwe IP-adressen op. Deze gegevens zijn
						gepseudonimiseerd en worden 90 dagen bewaard. Er worden voor deze eigen analytics geen
						cookies geplaatst en er gaat geen data naar derden.
					</p>
					<p className="mt-1 text-sm">
						Wij respecteren het <strong>Global Privacy Control</strong>-signaal (GPC). Stuurt uw
						browser een <code>Sec-GPC</code>-header mee, dan registreren wij uw paginabezoek niet,
						ook al is onze analytics al cookie- en IP-loos.
					</p>

					<h3 className="mt-4 font-medium text-gray-900">
						Geen Google Analytics, geen tracking-pixels
					</h3>
					<p className="mt-1 text-sm">
						Wij gebruiken <strong>geen Google Analytics</strong>, geen Meta-pixel, geen LinkedIn
						Insight Tag en geen andere externe trackers. Onze site stuurt geen bezoekgegevens naar
						advertentieplatformen of analytics-providers in de Verenigde Staten of elders. Alle
						bezoekstatistieken die wij verzamelen blijven binnen onze eigen infrastructuur.
					</p>

					<h3 className="mt-4 font-medium text-gray-900">Edge-statistieken (Cloudflare)</h3>
					<p className="mt-1 text-sm">
						Omdat onze site achter de Cloudflare-tunnel staat, registreert Cloudflare op
						infrastructuur-niveau geaggregeerde statistieken (aantal requests, bandbreedte,
						bot-scores, statuscodes). Deze data is technisch noodzakelijk voor het functioneren en
						beveiligen van de site (art. 6 lid 1 sub f) en bevat geen herleidbare bezoekprofielen.
					</p>

					<h3 className="mt-4 font-medium text-gray-900">Geen advertentie- of tracking-cookies</h3>
					<p className="mt-1 text-sm">
						Wij plaatsen geen advertentiecookies en gebruiken geen externe trackers voor
						advertentiedoeleinden. Er zijn op deze site geen advertenties.
					</p>
				</section>

				{/* 9. Uw rechten */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">9. Uw rechten</h2>
					<p className="mt-2">
						Onder de AVG heeft u de volgende rechten met betrekking tot uw persoonsgegevens:
					</p>
					<ul className="mt-3 list-disc space-y-2 pl-6 text-sm">
						<li>
							<strong>Inzage (art. 15).</strong> U kunt opvragen welke persoonsgegevens wij van u
							verwerken.
						</li>
						<li>
							<strong>Rectificatie (art. 16).</strong> U kunt onjuiste gegevens laten corrigeren.
						</li>
						<li>
							<strong>Verwijdering / recht om vergeten te worden (art. 17).</strong> U kunt
							verzoeken om verwijdering van uw gegevens. Voor bedrijfsgegevens uit openbare bronnen
							geldt dat vermelding op de gids stopt; de bron (KvK, KBO) wordt door ons niet
							beïnvloed.
						</li>
						<li>
							<strong>Beperking van de verwerking (art. 18).</strong> U kunt verzoeken om tijdelijke
							beperking terwijl een geschil of correctie loopt.
						</li>
						<li>
							<strong>Overdraagbaarheid (art. 20).</strong> U kunt uw zelf aangeleverde gegevens in
							een gestructureerd formaat opvragen.
						</li>
						<li>
							<strong>Bezwaar (art. 21).</strong> U kunt bezwaar maken tegen verwerkingen op basis
							van gerechtvaardigd belang, waaronder uw bedrijfsvermelding uit openbare bronnen.
						</li>
						<li>
							<strong>Intrekking van toestemming (art. 7 lid 3).</strong> Voor verwerkingen op basis
							van toestemming (nieuwsbrief, Telegram-koppeling) kunt u die op elk moment intrekken —
							zonder gevolg voor de rechtmatigheid van verwerkingen vóór die intrekking.
						</li>
						<li>
							<strong>Klacht indienen bij de toezichthouder (art. 77).</strong> Bent u van mening
							dat wij uw rechten niet respecteren? U kunt een klacht indienen bij de{" "}
							<a
								href="https://autoriteitpersoonsgegevens.nl"
								target="_blank"
								rel="noopener noreferrer"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								Autoriteit Persoonsgegevens
							</a>
							.
						</li>
					</ul>
					<p className="mt-3 text-sm">
						Om een recht uit te oefenen, stuur een e-mail naar{" "}
						<a
							href="mailto:privacy@ondernemenindekempen.nl"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							privacy@ondernemenindekempen.nl
						</a>
						. Om misbruik te voorkomen kunnen wij u vragen om uzelf te identificeren — niet meer dan
						nodig. Wij reageren binnen één maand.
					</p>
				</section>

				{/* 10. AI */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">
						10. Gebruik van kunstmatige intelligentie
					</h2>
					<p className="mt-2">
						Wij gebruiken AI (onder meer Claude van Anthropic en fal.ai voor beeldgeneratie) bij het
						schrijven van artikelen, het genereren van illustraties, en als hulp bij het opstellen
						van antwoorden op berichten. AI-gebruik is nooit volledig autonoom — een mens
						controleert en verstuurt. We nemen geen geautomatiseerde besluiten met rechtsgevolg voor
						u.
					</p>
					<p className="mt-2 text-sm">
						Een volledige uitleg staat op{" "}
						<Link
							href="/over-ai"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							/over-ai
						</Link>
						.
					</p>
				</section>

				{/* 11. Minderjarigen */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">11. Minderjarigen</h2>
					<p className="mt-2">
						Ondernemen in de Kempen richt zich op ondernemers en is niet bedoeld voor gebruikers
						onder de 16 jaar. Wij verzamelen niet bewust gegevens van minderjarigen. Ontdekt u dat
						wij toch gegevens van een minderjarige hebben verwerkt zonder geldige toestemming? Laat
						het ons weten — wij verwijderen die dan zo snel mogelijk.
					</p>
				</section>

				{/* 12. Geautomatiseerde besluitvorming */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">
						12. Geautomatiseerde besluitvorming en profilering
					</h2>
					<p className="mt-2">
						Wij nemen geen geautomatiseerde besluiten met aanzienlijke gevolgen voor u. Onder
						artikelen tonen we soms relevante bedrijven op basis van trefwoord-matching — dat is
						geen profilering van bezoekers en heeft geen rechtsgevolg.
					</p>
				</section>

				{/* 13. Wijzigingen aan dit beleid */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">13. Wijzigingen aan dit beleid</h2>
					<p className="mt-2">
						Wij kunnen dit privacybeleid aanpassen als onze dienst of de regelgeving verandert. De
						meest actuele versie staat altijd op deze pagina, met de datum van laatste wijziging
						bovenaan. Ingrijpende wijzigingen melden wij via onze nieuwsbrief of een banner op de
						site.
					</p>
				</section>

				{/* 14. Contact */}
				<section>
					<h2 className="text-lg font-semibold text-gray-900">14. Contact</h2>
					<p className="mt-2">Voor vragen over dit beleid of het uitoefenen van uw rechten:</p>
					<p className="mt-2 text-sm">
						E-mail:{" "}
						<a
							href="mailto:privacy@ondernemenindekempen.nl"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							privacy@ondernemenindekempen.nl
						</a>
						<br />
						Post: Theuws Consulting, Bèrschotten 15, 5531 NW Bladel
						<br />
						KvK: 71820132
					</p>
				</section>
			</div>

			{/* Disclaimer — aansprakelijkheid, content, links */}
			<div className="mt-12 border-t border-gray-200 pt-12">
				<h2 className="text-2xl font-bold tracking-tight text-gray-900">Disclaimer</h2>
				<div className="mt-6 space-y-6 text-gray-700">
					<section>
						<h3 className="text-lg font-semibold text-gray-900">Inhoud van de site</h3>
						<p className="mt-2">
							De informatie op deze website is met zorg samengesteld. Ondernemen in de Kempen kan
							echter niet garanderen dat de getoonde bedrijfsgegevens te allen tijde volledig,
							actueel en juist zijn. Aan de inhoud van deze website kunnen geen rechten worden
							ontleend.
						</p>
					</section>

					<section>
						<h3 className="text-lg font-semibold text-gray-900">Bedrijfsvermeldingen</h3>
						<p className="mt-2">
							Bedrijven zijn zelf verantwoordelijk voor de juistheid van hun aangeleverde gegevens.
							Ondernemen in de Kempen is niet aansprakelijk voor schade die voortvloeit uit het
							gebruik van op deze site vermelde bedrijfsgegevens of het contact met vermelde
							bedrijven.
						</p>
					</section>

					<section>
						<h3 className="text-lg font-semibold text-gray-900">Links naar externe websites</h3>
						<p className="mt-2">
							Deze website bevat links naar websites van derden. Ondernemen in de Kempen is niet
							verantwoordelijk voor de inhoud, het privacybeleid of de beschikbaarheid van deze
							externe websites.
						</p>
					</section>

					<section>
						<h3 className="text-lg font-semibold text-gray-900">Kennisbank</h3>
						<p className="mt-2">
							De artikelen in de kennisbank zijn bedoeld als algemene informatie en vormen geen
							professioneel advies. Raadpleeg altijd een deskundige voor specifiek advies over uw
							situatie. Zie ook{" "}
							<Link
								href="/over-ai"
								className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
							>
								/over-ai
							</Link>{" "}
							voor onze werkwijze bij AI-ondersteund schrijven.
						</p>
					</section>
				</div>
			</div>
		</div>
	);
}
