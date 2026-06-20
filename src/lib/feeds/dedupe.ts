/**
 * Cross-source dedupe helpers.
 *
 * Background: Several Kempen-relevant feeds republish the same article under
 * a different URL/GUID — most notably the DPG-trio (ED, BD, BN DeStem) and
 * the multiple Nieuwe Oogst editions. The per-source `(feed_source_id,
 * external_id)` unique index does not catch these; we need a cross-source
 * comparison on a normalised title.
 *
 * The signature is deliberately lossy: lowercase, punctuation/whitespace
 * stripped, capped at 60 chars. That collapses small editorial variations
 * ("Jan-Peter Balkenende" vs "Jan Peter Balkenende") while remaining stable
 * enough to compare across sources.
 */

const PUNCTUATION_REGEX = /[\p{P}\p{S}]/gu;
const WHITESPACE_REGEX = /\s+/g;

/**
 * Normalise a feed item title into a 60-char comparison signature.
 *
 *   "Ziekenhuizen overspoeld door griepgolf!" → "ziekenhuizenoverspoelddoorgriepgolf"
 *   ""                                        → ""
 *
 * Empty / whitespace-only titles return an empty string — callers should
 * treat that as "no signature" and skip the dedupe check rather than match
 * every other empty-title row.
 */
export function makeTitleSignature(title: string | null | undefined): string {
	if (!title) return "";
	const lowered = title.toLowerCase();
	const noPunct = lowered.replace(PUNCTUATION_REGEX, "");
	const noSpace = noPunct.replace(WHITESPACE_REGEX, "");
	return noSpace.slice(0, 60);
}
