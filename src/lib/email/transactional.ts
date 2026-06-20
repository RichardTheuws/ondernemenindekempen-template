import { createHmac } from "node:crypto";
import { sendEmail } from "./send";
import { wrapTemplate } from "./templates";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";
function getObjectionSecret(): string {
	const secret = process.env.OBJECTION_SECRET;
	if (!secret) throw new Error("OBJECTION_SECRET environment variable is required");
	return secret;
}

/**
 * Generate a signed HMAC-SHA256 token for client objection links.
 * Token format: claimId.expiresAt.hmac
 */
export function generateObjectionToken(claimId: number): string {
	const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60; // 30 days
	const payload = `${claimId}.${expiresAt}`;
	const hmac = createHmac("sha256", getObjectionSecret()).update(payload).digest("hex");
	return `${payload}.${hmac}`;
}

/**
 * Verify an objection token. Returns the claim ID if valid, null otherwise.
 */
export function verifyObjectionToken(token: string): number | null {
	const parts = token.split(".");
	if (parts.length !== 3) return null;

	const [claimIdStr, expiresAtStr, hmac] = parts;
	const claimId = Number(claimIdStr);
	const expiresAt = Number(expiresAtStr);

	if (Number.isNaN(claimId) || Number.isNaN(expiresAt)) return null;

	// Check expiry
	if (Math.floor(Date.now() / 1000) > expiresAt) return null;

	// Verify HMAC
	const payload = `${claimIdStr}.${expiresAtStr}`;
	const expected = createHmac("sha256", getObjectionSecret()).update(payload).digest("hex");
	if (hmac !== expected) return null;

	return claimId;
}

export async function sendPasswordResetEmail(email: string, code: string): Promise<boolean> {
	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Wachtwoord herstellen</h2>
		<p style="color: #4B5563; line-height: 1.5;">Je hebt een verzoek ingediend om je wachtwoord te herstellen bij Ondernemen in de Kempen.</p>
		<p style="color: #4B5563;">Je verificatiecode is:</p>
		<div style="background: #F3F4F6; border-radius: 8px; padding: 16px; text-align: center; margin: 24px 0;">
			<span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #111827;">${code}</span>
		</div>
		<p style="color: #4B5563;">Deze code is 15 minuten geldig.</p>
		<p style="color: #9CA3AF; font-size: 12px;">Als je dit verzoek niet heeft ingediend, kun je deze e-mail negeren.</p>
	`);

	return sendEmail(email, "Wachtwoord herstellen — Ondernemen in de Kempen", html);
}

export async function sendClaimApprovedEmail(email: string, entityName: string): Promise<boolean> {
	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Claim goedgekeurd</h2>
		<p style="color: #4B5563; line-height: 1.5;">Goed nieuws! Je claim op <strong>${entityName}</strong> bij Ondernemen in de Kempen is goedgekeurd.</p>
		<p style="color: #4B5563;">Je kunt nu je profiel beheren:</p>
		<p><a href="${SITE_URL}/profiel" style="display: inline-block; background: #111827; color: #fff; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px;">Naar mijn profiel</a></p>
	`);

	return sendEmail(email, "Claim goedgekeurd — Ondernemen in de Kempen", html);
}

export async function sendClaimRejectedEmail(email: string, entityName: string): Promise<boolean> {
	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Claim afgewezen</h2>
		<p style="color: #4B5563; line-height: 1.5;">Je claim op <strong>${entityName}</strong> bij Ondernemen in de Kempen is helaas afgewezen.</p>
		<p style="color: #4B5563;">Neem contact op als je vragen heeft:</p>
		<p><a href="${SITE_URL}/contact" style="color: #111827;">Contact opnemen</a></p>
	`);

	return sendEmail(email, "Claim afgewezen — Ondernemen in de Kempen", html);
}

export async function sendWelcomeEmail(email: string, name: string): Promise<boolean> {
	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Welkom, ${name}!</h2>
		<p style="color: #4B5563; line-height: 1.5;">Je account bij Ondernemen in de Kempen is aangemaakt. Je kunt nu een bedrijfsprofiel claimen en beheren.</p>
		<p style="color: #4B5563;">Ga direct aan de slag:</p>
		<p><a href="${SITE_URL}/profiel-claimen/zoeken" style="display: inline-block; background: #111827; color: #fff; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px;">Profiel claimen</a></p>
	`);

	return sendEmail(email, "Welkom bij Ondernemen in de Kempen", html);
}

/**
 * Double opt-in confirmation email.
 * Sends a "Bevestig je inschrijving" mail with a confirm button.
 * The subscriber only becomes active (status='active', confirmed_at set) after they click.
 *
 * @param email - Recipient email address
 * @param confirmToken - Cryptographically random token (64 hex chars) stored in subscribers.confirm_token
 */
export async function sendSubscriptionConfirmEmail(
	email: string,
	confirmToken: string,
): Promise<boolean> {
	const confirmUrl = `${SITE_URL}/api/nieuwsbrief/bevestigen?token=${encodeURIComponent(confirmToken)}`;

	// NOTE: no unsubscribe link on the confirmation mail — there is nothing to unsubscribe from yet.
	// AVG vereist expliciete bevestiging (art. 5 lid 1 sub a: behoorlijkheid/transparantie).
	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Bevestig je inschrijving</h2>
		<p style="color: #4B5563; line-height: 1.5;">Je hebt zich aangemeld voor de nieuwsbrief van Ondernemen in de Kempen. Klik op de onderstaande knop om je inschrijving te bevestigen.</p>
		<p style="margin: 24px 0;"><a href="${confirmUrl}" style="display: inline-block; background: #0C7ABF; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-size: 14px; font-weight: 600;">Inschrijving bevestigen</a></p>
		<p style="color: #4B5563; line-height: 1.5; font-size: 13px;">Werkt de knop niet? Kopieer deze link in je browser:<br><span style="color: #0C7ABF; word-break: break-all;">${confirmUrl}</span></p>
		<p style="color: #9CA3AF; font-size: 12px; margin-top: 24px;">Deze link is 30 dagen geldig. Als je zich niet heeft aangemeld, kun je deze e-mail negeren — zonder bevestiging ontvang je geen nieuwsbrieven.</p>
	`);

	return sendEmail(email, "Bevestig je inschrijving — Ondernemen in de Kempen", html);
}

export async function sendRegistrationConfirmEmail(
	email: string,
	businessName: string,
): Promise<boolean> {
	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Aanmelding ontvangen</h2>
		<p style="color: #4B5563; line-height: 1.5;">Je aanmelding voor <strong>${businessName}</strong> bij Ondernemen in de Kempen is ontvangen.</p>
		<p style="color: #4B5563;">Wij beoordelen je aanmelding en nemen zo spoedig mogelijk contact op. Na goedkeuring wordt je bedrijf zichtbaar in de bedrijvengids.</p>
	`);

	return sendEmail(email, "Aanmelding ontvangen — Ondernemen in de Kempen", html);
}

export async function sendNewMessageEmail(
	to: string,
	senderName: string,
	subject: string,
	bodyPreview: string,
	conversationUrl: string,
): Promise<boolean> {
	const escapedPreview = bodyPreview
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/\n/g, "<br>");

	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Nieuw bericht van ${senderName.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</h2>
		<p style="color: #4B5563; line-height: 1.5;"><strong>Onderwerp:</strong> ${subject.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
		<div style="background: #F3F4F6; border-radius: 8px; padding: 16px; margin: 16px 0;">
			<p style="color: #4B5563; line-height: 1.5; margin: 0;">${escapedPreview}</p>
		</div>
		<p><a href="${conversationUrl}" style="display: inline-block; background: #111827; color: #fff; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px;">Bekijk bericht</a></p>
		<p style="color: #9CA3AF; font-size: 12px;">Je ontvangt dit bericht omdat iemand je een bericht heeft gestuurd via Ondernemen in de Kempen.</p>
	`);

	return sendEmail(to, `Nieuw bericht van ${senderName} — Ondernemen in de Kempen`, html);
}

export async function sendAgencyNotificationEmail(
	clientEmail: string,
	agencyName: string,
	businessName: string,
	claimId: number,
): Promise<boolean> {
	const objectionToken = generateObjectionToken(claimId);
	const objectionUrl = `${SITE_URL}/api/profiel/bezwaar?token=${encodeURIComponent(objectionToken)}`;

	const html = wrapTemplate(`
		<h2 style="margin: 0 0 12px; font-size: 18px; color: #111827;">Profielbeheer door ${agencyName}</h2>
		<p style="color: #4B5563; line-height: 1.5;"><strong>${agencyName}</strong> is vanaf nu de beheerder van het bedrijfsprofiel van <strong>${businessName}</strong> op Ondernemen in de Kempen.</p>
		<h3 style="margin: 20px 0 8px; font-size: 15px; color: #111827;">Wat betekent dit?</h3>
		<ul style="color: #4B5563; line-height: 1.8; padding-left: 20px;">
			<li>${agencyName} kan jullie profiel bijwerken: beschrijving, contactgegevens, logo en foto&apos;s</li>
			<li>${agencyName} kan namens jullie nieuws en evenementen publiceren</li>
			<li>Jullie gegevens worden niet verkocht of gedeeld met derden</li>
		</ul>
		<p style="color: #4B5563; line-height: 1.5;">Dit is een gratis service van Ondernemen in de Kempen, de non-profit bedrijvengids voor de Kempen.</p>
		<h3 style="margin: 20px 0 8px; font-size: 15px; color: #111827;">Niet mee eens?</h3>
		<p style="color: #4B5563; line-height: 1.5;">Als je niet wilt dat ${agencyName} je profiel beheert, kun je bezwaar maken door op de onderstaande knop te klikken:</p>
		<p style="margin: 20px 0;"><a href="${objectionUrl}" style="display: inline-block; background: #DC2626; color: #fff; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px;">Bezwaar maken</a></p>
		<p style="color: #9CA3AF; font-size: 12px;">Deze link is 30 dagen geldig.</p>
	`);

	return sendEmail(
		clientEmail,
		`${agencyName} beheert nu jullie bedrijfsprofiel op Ondernemen in de Kempen`,
		html,
	);
}
