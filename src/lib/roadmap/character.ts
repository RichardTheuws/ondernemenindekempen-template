/**
 * Shared character-component helpers. Keep this file purely logical so it
 * can be unit-tested without a DOM.
 */

export interface CharacterMessage {
	/** Body text shown in the speech balloon (1-2 sentences). */
	text: string;
	/** Visible CTA label ("Help mee" by default). */
	ctaLabel: string;
	/** CTA destination href. */
	ctaHref: string;
	/** Slug of the character image variant, without extension. */
	imageSlug: string;
}

/**
 * Default fallback. Matches docs/roadmap/character-messages.md #11 "Fallback".
 */
export const DEFAULT_CHARACTER_MESSAGE: CharacterMessage = {
	text: "Ik bouw mee aan OidK. Heb je een minuut om te vertellen wat jij graag anders zou zien?",
	ctaLabel: "Help mee ►",
	ctaHref: "/survey/richting",
	imageSlug: "streekoudje-1-default",
};

/**
 * Per-context character messages. Copy comes from
 * docs/roadmap/character-messages.md. If a context is missing here we fall
 * back to DEFAULT_CHARACTER_MESSAGE.
 *
 * The key is the normalised context returned by pathToContextKey().
 */
export const CHARACTER_MESSAGES_BY_CONTEXT: Record<string, CharacterMessage> = {
	homepage: {
		text: "Welkom in de Kempen. Ik help dit platform beter maken — doe je mee?",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-1-default",
	},
	kennisbank: {
		text: "Fijn dat je iets leest. Welk artikel of welke functie mis je nog? Laat het weten.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-2-wave",
	},
	nieuws: {
		text: "Nieuws uit de Kempen lezen is één ding. Vertel me waar we er meer mee kunnen doen.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-1-default",
	},
	bedrijvengids: {
		text: "Vind je wat je zoekt? Zo niet — ik hoor het graag, daar verbeter ik de gids mee.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-2-wave",
	},
	evenementen: {
		text: "Op zoek naar iets leuks? Of mis je een soort event dat er nog niet is? Laat het me weten.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-1-default",
	},
	ondernemersverenigingen: {
		text: "Veel verenigingen vragen om ledenbeheer. Is dat ook iets voor jou? Even twee minuten?",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-2-wave",
	},
	aanmelden: {
		text: "Goed dat je er aan denkt. Eerst één korte vraag helpt ons jouw profiel beter te maken.",
		ctaLabel: "Start kort ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-1-default",
	},
	"over-ons": {
		text: "Je bent er nu toch — help je mee de koers te bepalen? Anoniem, 2 minuten.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-2-wave",
	},
	contact: {
		text: "Je bent er nu toch — help je mee de koers te bepalen? Anoniem, 2 minuten.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-2-wave",
	},
	roadmap: {
		text: "Mis je een idee in de lijst? Laat het weten via de vragenlijst — dan komt het erbij.",
		ctaLabel: "Help mee ►",
		ctaHref: "/survey/richting",
		imageSlug: "streekoudje-1-default",
	},
};

/**
 * Return the character message for a given pathname. Uses the normalised
 * context key so detail pages share copy with their parent section.
 */
export function messageForPath(pathname: string): CharacterMessage {
	const key = pathToContextKey(pathname);
	return CHARACTER_MESSAGES_BY_CONTEXT[key] ?? DEFAULT_CHARACTER_MESSAGE;
}

/**
 * SessionStorage key — when set to "1", the character has been shown (and/or
 * dismissed) in this browser tab and should not be shown again until the tab
 * is closed and reopened. We deliberately use sessionStorage instead of
 * localStorage so a fresh visit is always greeted, but a single visit is
 * never nagged across pages.
 */
export const SESSION_SHOWN_KEY = "oidk_character_shown";

/**
 * @deprecated Replaced by SESSION_SHOWN_KEY (per-session, not per-context).
 * Kept exported only because old localStorage entries with this key may
 * still exist in browsers; we no longer read or write them.
 */
export const DISMISS_STORAGE_KEY = "oidk_character_dismissed";

/**
 * Map any pathname to a stable "context key" used for dismiss tracking and
 * server-side message lookup. We normalise slug-tails so that
 *   /bedrijvengids/alpha and /bedrijvengids/beta share the same cooldown.
 */
export function pathToContextKey(pathname: string): string {
	if (!pathname || pathname === "/") return "homepage";
	// Strip query and hash.
	const clean = pathname.split("?")[0].split("#")[0];
	const parts = clean.split("/").filter(Boolean);

	if (parts.length === 0) return "homepage";

	// First segment is our primary key; second is kept only when it's a
	// well-known sub-context (e.g. /profiel/dashboard).
	const [first, second] = parts;

	if (first === "profiel" && second === "dashboard") return "profiel-dashboard";
	if (first === "survey") return "survey"; // we don't show on survey itself
	if (first === "admin") return "admin"; // we don't show on admin either

	// For everything else, key by the section only — detail pages share a
	// cooldown with their parent so a user who dismissed on
	// /bedrijvengids/alpha is not re-shown the bubble on /bedrijvengids/beta.
	return first;
}

/**
 * Decide whether the character should be shown for a given context. We hide
 * on admin/survey paths (already there) and respect the per-session
 * "already shown" flag passed from sessionStorage.
 */
export function shouldShowInSession(contextKey: string, sessionShown: boolean): boolean {
	if (contextKey === "admin" || contextKey === "survey") return false;
	return !sessionShown;
}
