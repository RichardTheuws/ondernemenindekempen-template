/**
 * Community-UI design tokens.
 *
 * Single source-of-truth voor community-specifieke UI-kleuren, emojis en
 * layout-ritmes. Volgt brief 04 §2. De brand-style-guide.ts blijft
 * source-of-truth voor AI-beeldgeneratie; deze file is puur voor UI.
 *
 * **Regel**: nooit hardcoden in components — altijd via tokens. Statuskleuren
 * zijn altijd gecombineerd met een tekst-label of icoon (kleurenblindheid).
 *
 * Hergebruikt waar mogelijk bestaande OIDK-primitives:
 *   - Brand blue `#0C7ABF` (uit brand-style-guide.ts)
 *   - Off-white body `#FAFAF8`
 *   - Crème accent `#FDF8F3`
 */

import {
	REACTION_EMOJIS,
	REACTION_EMOJI_GLYPHS,
	REACTION_EMOJI_LABELS,
	type ReactionEmoji,
} from "./community/types";

// ---------------------------------------------------------------------------
// Kleuren — section-gebruik
// ---------------------------------------------------------------------------

export const COMMUNITY_COLORS = {
	bg: {
		page: "#FAFAF8",
		card: "#FFFFFF",
		cardAccent: "#FDF8F3",
	},
	brand: {
		primary: "#0C7ABF",
		primaryHover: "#0A68A3",
	},
	text: {
		body: "#1F2937",
		subtle: "#6B7280",
	},
	border: {
		subtle: "#E5E7EB",
	},
	classifieds: {
		accent: "#FFF7ED",
		price: "#92400E",
	},
	status: {
		active: "#047857",
		archived: "#6B7280",
		review: "#B45309",
		hidden: "#B91C1C",
		expired: "#9CA3AF",
	},
	admin: {
		accent: "#7C3AED",
	},
} as const;

// ---------------------------------------------------------------------------
// Status-kleur + label mapping voor thread/comment/report
// ---------------------------------------------------------------------------

export interface StatusStyle {
	/** Tailwind class-fragment voor achtergrond + tekst + border. */
	className: string;
	/** NL-label, altijd tonen (nooit alleen kleur). */
	label: string;
}

/** Samengestelde style-tokens voor thread-status-badges. */
export const THREAD_STATUS_TOKENS: Record<
	"draft" | "published" | "under_review" | "hidden" | "archived" | "locked",
	StatusStyle
> = {
	draft: { className: "bg-gray-100 text-gray-700 border-gray-200", label: "Concept" },
	published: {
		className: "bg-emerald-50 text-emerald-800 border-emerald-200",
		label: "Live",
	},
	under_review: {
		className: "bg-amber-50 text-amber-800 border-amber-200",
		label: "Onder review",
	},
	hidden: { className: "bg-slate-200 text-slate-700 border-slate-300", label: "Verborgen" },
	archived: { className: "bg-gray-100 text-gray-600 border-gray-200", label: "Gearchiveerd" },
	locked: { className: "bg-slate-100 text-slate-700 border-slate-300", label: "Gesloten" },
};

/** Samengestelde style-tokens voor report-status-badges. */
export const REPORT_STATUS_TOKENS: Record<
	"open" | "under_review" | "resolved_ok" | "resolved_hidden" | "dismissed",
	StatusStyle
> = {
	open: { className: "bg-amber-50 text-amber-800 border-amber-200", label: "Open" },
	under_review: {
		className: "bg-amber-100 text-amber-900 border-amber-300",
		label: "Onder review",
	},
	resolved_ok: {
		className: "bg-emerald-50 text-emerald-800 border-emerald-200",
		label: "Afgerond — geen actie",
	},
	resolved_hidden: {
		className: "bg-slate-200 text-slate-700 border-slate-300",
		label: "Afgerond — verborgen",
	},
	dismissed: {
		className: "bg-gray-100 text-gray-600 border-gray-200",
		label: "Afgewezen",
	},
};

// ---------------------------------------------------------------------------
// Vlag-SVG-strings (Twemoji-stijl inline SVG).
//
// Gekozen tegen OS-emoji 🇳🇱 / 🇧🇪 omdat rendering tussen Windows/macOS/Android
// onbetrouwbaar is. Inline SVG garandeert visuele consistentie.
//
// Gebruik:
//   import { COUNTRY_FLAG_SVG } from "@/lib/community-tokens";
//   <span dangerouslySetInnerHTML={{ __html: COUNTRY_FLAG_SVG.nl }} />
//
// Zie `CountryFlag`-component voor de geprefereerde wrapping.
// ---------------------------------------------------------------------------

export const COUNTRY_FLAG_SVG: Record<"nl" | "be", string> = {
	nl: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 6" aria-hidden="true" class="inline-block h-3 w-4 rounded-sm shadow-sm"><rect width="9" height="2" fill="#AE1C28"/><rect y="2" width="9" height="2" fill="#FFFFFF"/><rect y="4" width="9" height="2" fill="#21468B"/></svg>`,
	be: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 6" aria-hidden="true" class="inline-block h-3 w-4 rounded-sm shadow-sm"><rect width="3" height="6" fill="#000000"/><rect x="3" width="3" height="6" fill="#FAE042"/><rect x="6" width="3" height="6" fill="#ED2939"/></svg>`,
};

export const COUNTRY_LABELS: Record<"nl" | "be", string> = {
	nl: "Nederland",
	be: "België",
};

// ---------------------------------------------------------------------------
// Reactie-emoji-mapping — re-export uit types.ts voor convenience, plus
// label-set voor UI.
// ---------------------------------------------------------------------------

export { REACTION_EMOJIS, REACTION_EMOJI_GLYPHS, REACTION_EMOJI_LABELS };
export type { ReactionEmoji };

/** Geordende lijst voor `ReactionBar` — volgorde van brief-04 §2.6. */
export const REACTION_ORDER: ReactionEmoji[] = [
	"interesse",
	"samenwerken",
	"vraag",
	"tip",
	"lokaal",
	"bedankt",
];

// ---------------------------------------------------------------------------
// Spacing-utility voor feed-ritmes.
// ---------------------------------------------------------------------------

/**
 * Community-specifieke spacing-schaal. Gebruik als `className` op wrapper-divs.
 *
 * Waarom niet gewoon Tailwind-utilities? Omdat het ritme per context verschilt
 * (thread-cards vs comments vs page-padding) en de brief deze ratio's expliciet
 * vastlegt. Eén constante voorkomt per-component-drift.
 */
export const SPACING = {
	/** Tussen ThreadCards in lijst: 12px mobiel / 16px desktop. */
	threadList: "space-y-3 sm:space-y-4",
	/** Tussen CommentCards in thread: 24px. */
	commentList: "space-y-6",
	/** Page-padding standaard OIDK-patroon. */
	pageX: "px-4 sm:px-6 lg:px-8",
	pageY: "py-6 sm:py-8",
	/** Content-widths per page-type. */
	maxWidthDetail: "max-w-3xl",
	maxWidthList: "max-w-5xl",
	maxWidthGrid: "max-w-7xl",
} as const;

// ---------------------------------------------------------------------------
// Focus-ring (consistent met bestaand OIDK).
// ---------------------------------------------------------------------------

export const FOCUS_RING =
	"focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2";
