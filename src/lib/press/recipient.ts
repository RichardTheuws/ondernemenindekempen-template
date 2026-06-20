/**
 * Recipient qualification for press/outreach contacts.
 *
 * Single source of truth shared between the send API route and the admin
 * selection UI, so the salutation a recipient actually receives always matches
 * the badge/guard shown when selecting them (no API↔UI drift).
 *
 * Background: press releases were sent with a hardcoded "Geachte redactie van …"
 * greeting that ignored `press_contacts.type`. Associations (`organisatie`) and
 * municipalities (`gemeente`) are not press — addressing them as "redactie" is a
 * qualification error. The greeting is now derived from the contact type, and
 * the admin guards against blasting a press release at non-press recipients.
 */

export type PressContactType =
	| "dagblad"
	| "weekblad"
	| "omroep"
	| "online"
	| "magazine"
	| "organisatie"
	| "gemeente";

/** Types that are genuine press/redactie — the intended audience of a press release. */
const PRESS_TYPES: ReadonlySet<string> = new Set<PressContactType>([
	"dagblad",
	"weekblad",
	"omroep",
	"online",
	"magazine",
]);

export type RecipientCategory = "pers" | "vereniging" | "gemeente";

export const RECIPIENT_CATEGORY_LABELS: Record<RecipientCategory, string> = {
	pers: "Pers",
	vereniging: "Vereniging",
	gemeente: "Gemeente",
};

/** True when the contact is a real press/redactie contact (vs. an association or municipality). */
export function isPressType(type: string): boolean {
	return PRESS_TYPES.has(type);
}

/** Coarse recipient category used for badges, guards, and greeting selection. */
export function recipientCategory(type: string): RecipientCategory {
	if (type === "organisatie") return "vereniging";
	if (type === "gemeente") return "gemeente";
	return "pers";
}

/**
 * Build the opening salutation for a recipient, tuned to who they actually are.
 *
 * - Pers: formal "Geachte redactie van …" (or the named journalist).
 * - Vereniging: warm "Beste bestuur van …" (or "Beste {name}") — partners, not press.
 * - Gemeente: formal "Geachte communicatieafdeling van …" (or the named contact).
 */
export function recipientGreeting(
	type: string,
	organization: string,
	contactName?: string | null,
): string {
	const name = contactName?.trim();

	switch (recipientCategory(type)) {
		case "vereniging":
			return name ? `Beste ${name},` : `Beste bestuur van ${organization},`;
		case "gemeente":
			return name ? `Geachte ${name},` : `Geachte communicatieafdeling van ${organization},`;
		default:
			return name ? `Geachte ${name},` : `Geachte redactie van ${organization},`;
	}
}
