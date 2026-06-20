// Mail-template voor herziening van magic-link claims uit april-2026.
// Stuurt elk profielhouder een nette uitleg + 2 knoppen (bevestigen / intrekken).

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

interface RenderInput {
	toName?: string | null;
	businessName: string;
	confirmationToken: string;
}

interface Rendered {
	subject: string;
	body: string;
}

export function renderClaimReconfirmation(input: RenderInput): Rendered {
	const greeting = input.toName ? `Beste ${input.toName},` : "Beste ondernemer,";
	const confirmUrl = `${BASE_URL}/api/profiel/herziening/bevestigen?token=${input.confirmationToken}`;
	const withdrawUrl = `${BASE_URL}/api/profiel/herziening/intrekken?token=${input.confirmationToken}`;

	const subject = `Even checken: heb je ${input.businessName} bewust geclaimd op Ondernemen in de Kempen?`;

	const body = `${greeting}

In april stuurde ik je vanuit Ondernemen in de Kempen — de gratis bedrijvengids voor de Kempen — een mail met een directe link om je bedrijfsprofiel "${input.businessName}" te claimen.

Bij het opruimen van de administratie ontdekte ik iets vervelends: het bleek dat de claim-link automatisch geactiveerd kon worden door beveiligingssoftware in je e-mail. Veel e-mailprogramma's (Gmail, Outlook, je provider) openen tegenwoordig automatisch alle links in inkomende mails om phishing tegen te gaan. In ons geval voltooide dat onbedoeld de claim, zonder dat jij er bewust voor koos.

Uit onze analyse blijkt dat dit waarschijnlijk in 198 gevallen is gebeurd. Daarom doe ik het netjes opnieuw: ik vraag je expliciet wat je wilt.

Twee mogelijkheden:

──────────────────────────────────────────────
1. JA, ik wil mijn profiel "${input.businessName}" beheren:
   ${confirmUrl}

2. NEE, dit was niet mijn bedoeling — trek de claim in:
   ${withdrawUrl}
──────────────────────────────────────────────

Wat gebeurt er als je niets doet?
Dan trekken we de claim na 30 dagen automatisch in. Je profiel staat dan weer als "niet-geclaimd" in de gids — je bedrijf blijft gewoon zichtbaar (we tonen openbare KvK-gegevens), je hoeft er niets voor te doen.

Wat hebben we ondertussen technisch gefixt?
De claim-flow vereist nu een handmatige bevestiging op een pagina (een echte klik op een knop), zodat dit type vergissing niet meer kan ontstaan. Meer details staan op:
${BASE_URL}/ontwikkeling

Sorry voor de verwarring — en bedankt voor je geduld.

Met vriendelijke groet,
Richard Theuws
Ondernemen in de Kempen
${BASE_URL}

PS: Heb je vragen of klopt iets niet? Mail gerust terug naar privacy@ondernemenindekempen.nl, dan reageer ik persoonlijk.
`;

	return { subject, body };
}
