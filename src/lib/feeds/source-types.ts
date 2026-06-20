/**
 * Public-facing source types used to group news items on the /nieuws page.
 *
 * These are derived from `feed_sources.entity_type` (DB enum:
 * business | association | gemeente | null) and a name-based heuristic for
 * categories that don't exist as separate entity types yet (regionaal,
 * sectoraal, overheid). Heuristic matches are intentionally narrow — items
 * that don't match anything fall through to "algemeen".
 */
export const SOURCE_TYPES = [
	"gemeente",
	"vereniging",
	"regionaal",
	"sectoraal",
	"overheid",
	"algemeen",
] as const;

export type SourceType = (typeof SOURCE_TYPES)[number];

export const SOURCE_TYPE_LABELS: Record<SourceType, string> = {
	gemeente: "Gemeente",
	vereniging: "Vereniging",
	regionaal: "Regionaal",
	sectoraal: "Sectoraal",
	overheid: "Overheid",
	algemeen: "Algemeen",
};

const REGIONAL_HINTS = [
	"brabant",
	"kempen",
	"de kempen",
	"zlto",
	"vno-ncw",
	"brainport",
	"rewin",
	"nbtc",
	"omroep brabant",
	"ed.nl",
	"eindhovens dagblad",
	"vrt",
	"radio2 antwerpen",
];

const SECTORAL_HINTS = [
	"agrofood",
	"horeca",
	"bouw",
	"metaal",
	"industrie",
	"techniek",
	"retail",
	"detailhandel",
	"zorg",
	"onderwijs",
	"energie",
	"logistiek",
	"transport",
];

const GOVERNMENT_HINTS = [
	"provincie",
	"rijksoverheid",
	"belastingdienst",
	"kvk",
	"rvo",
	"ministerie",
	"overheid",
	"vlaanderen",
	"brussel",
];

/**
 * Map an entity_type + source name to a public-facing source type.
 *
 * Order of resolution:
 *  1. entity_type=gemeente → "gemeente"
 *  2. entity_type=association → "vereniging"
 *  3. name matches government hint → "overheid"
 *  4. name matches regional hint → "regionaal"
 *  5. name matches sectoral hint → "sectoraal"
 *  6. fallback → "algemeen"
 */
export function classifySource(
	entityType: string | null | undefined,
	sourceName: string | null | undefined,
): SourceType {
	if (entityType === "gemeente") return "gemeente";
	if (entityType === "association") return "vereniging";

	const name = (sourceName ?? "").toLowerCase();
	if (name) {
		if (GOVERNMENT_HINTS.some((h) => name.includes(h))) return "overheid";
		if (REGIONAL_HINTS.some((h) => name.includes(h))) return "regionaal";
		if (SECTORAL_HINTS.some((h) => name.includes(h))) return "sectoraal";
	}
	return "algemeen";
}
