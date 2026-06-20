/**
 * Category icon utility — maps category slugs to pre-generated icon images.
 * Icons live in /public/uploads/categories/{slug}.webp (12 parent categories).
 * For subcategories, the parent category's icon is used.
 */

const CATEGORY_ICON_SLUGS = new Set([
	"agrosector",
	"bouwnijverheid",
	"detailhandel-en-ambachten",
	"groothandel",
	"horeca-catering-sport-recreatie",
	"industrie",
	"kinderopvang",
	"kunst-cultuur-media",
	"particulier-onderwijs",
	"vervoer",
	"zakelijke-dienstverlening",
	"zorg",
]);

/**
 * Returns the icon URL for a category slug, or null if no icon exists.
 * For subcategories, pass the parent slug to resolve to the parent icon.
 */
export function getCategoryIconUrl(slug: string, parentSlug?: string | null): string | null {
	if (CATEGORY_ICON_SLUGS.has(slug)) {
		return `/uploads/categories/${slug}.webp`;
	}
	if (parentSlug && CATEGORY_ICON_SLUGS.has(parentSlug)) {
		return `/uploads/categories/${parentSlug}.webp`;
	}
	return null;
}
