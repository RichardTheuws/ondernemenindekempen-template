/**
 * Build the `title` value for kennisbank-article metadata.
 *
 * The root layout (src/app/layout.tsx) defines a title-template:
 *   "%s | Ondernemen in de Kempen"
 * which appends the suffix " | Ondernemen in de Kempen" (27 chars) to every
 * page title that uses a plain string.
 *
 * Google truncates SERP titles at ~60 characters. For long kennisbank-titles
 * the brand-suffix pushes primary keywords past the cut-off (live-verified
 * on prod 2026-05-18 / v1.50 — see `feedback_kennisbank_title_cap.md`).
 *
 * Rule:
 *   - title.length <= 34 chars → return the raw string, let the layout-template
 *     append the brand-suffix (total <= 60 chars, brand visible in SERP).
 *   - title.length >  34 chars → return `{ absolute: title }` so Next.js skips
 *     the template entirely and the DB-title stands on its own (≤ ~70 chars,
 *     no brand-suffix cluttering the SERP cut-off).
 *
 * Boundary 34 = 60 (SERP budget) − " | Ondernemen in de Kempen".length (26).
 */
export const KENNISBANK_BRAND_SUFFIX = " | Ondernemen in de Kempen";
export const KENNISBANK_SERP_BUDGET = 60;
export const KENNISBANK_BRAND_SUFFIX_BUDGET =
	KENNISBANK_SERP_BUDGET - KENNISBANK_BRAND_SUFFIX.length; // 34

/**
 * Returns the metadata `title` value, or `undefined` when no usable title is
 * available (caller can fall back to "Artikel niet gevonden").
 */
export function buildKennisbankTitle(
	rawTitle: string | null | undefined,
): string | { absolute: string } | undefined {
	if (!rawTitle) return undefined;
	const title = rawTitle.trim();
	if (title.length === 0) return undefined;

	// Defensive: if the DB-title already contains the brand-suffix (unlikely
	// but possible via copy-paste in admin), never double-append.
	if (title.endsWith(KENNISBANK_BRAND_SUFFIX)) {
		return { absolute: title };
	}

	if (title.length <= KENNISBANK_BRAND_SUFFIX_BUDGET) {
		return title;
	}

	return { absolute: title };
}
