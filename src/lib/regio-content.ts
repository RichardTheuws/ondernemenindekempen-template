import type { Gemeente } from "@/lib/gemeenten";

/**
 * Approximate center coordinates per gemeente. Used voor "Buurgemeenten"-
 * cross-links op /regio/[gemeente]. Source-of-truth voor SEO-cross-linking;
 * geduplicatie met src/app/(public)/de-kempen/page.tsx wordt opgeschoond zodra
 * gemeenten.lat/lng DB-kolommen erbij komen (rapport 05 §1.4).
 */
export const GEMEENTE_COORDS: Record<string, [number, number]> = {
	// Nederlandse Kempen
	bladel: [51.3683, 5.2208],
	"reusel-de-mierden": [51.3805, 5.1579],
	eersel: [51.3575, 5.3181],
	bergeijk: [51.3192, 5.3583],
	oirschot: [51.4906, 5.2896],
	veldhoven: [51.4183, 5.4028],
	valkenswaard: [51.3508, 5.4597],
	waalre: [51.3878, 5.4432],
	eindhoven: [51.4416, 5.4697],
	hilvarenbeek: [51.4858, 5.1375],
	"son-en-breugel": [51.5097, 5.4993],
	nuenen: [51.4667, 5.5333],
	"heeze-leende": [51.364, 5.5587],
	cranendonck: [51.3042, 5.5889],
	best: [51.5, 5.3833],
	"baarle-nassau": [51.4472, 4.9308],
	// Belgische Kempen
	mol: [51.1919, 5.1166],
	"oud-turnhout": [51.3198, 4.9841],
	vosselaar: [51.3081, 4.8883],
	nijlen: [51.161, 4.6701],
	turnhout: [51.3225, 4.9447],
	geel: [51.1656, 4.9892],
	herentals: [51.1766, 4.8325],
	kasterlee: [51.2405, 4.9674],
	beerse: [51.3198, 4.853],
	arendonk: [51.3228, 5.0842],
	"baarle-hertog": [51.4386, 4.9283],
	balen: [51.1694, 5.1706],
	dessel: [51.2361, 5.1142],
	grobbendonk: [51.1925, 4.7353],
	herenthout: [51.1375, 4.7553],
	herselt: [51.0522, 4.8689],
	hoogstraten: [51.3969, 4.7642],
	hulshout: [51.0756, 4.7947],
	laakdal: [51.0778, 4.9778],
	lille: [51.2425, 4.8225],
	meerhout: [51.1322, 5.0892],
	merksplas: [51.3583, 4.8653],
	olen: [51.1453, 4.8594],
	ravels: [51.3661, 5.0508],
	retie: [51.2678, 5.0817],
	rijkevorsel: [51.3492, 4.7594],
	westerlo: [51.0878, 4.9119],
};

/**
 * Truncate a string to maxLength characters without breaking mid-word where
 * possible. Adds an ellipsis when truncated. Returns the full string if it
 * already fits.
 */
export function truncate(input: string, maxLength: number): string {
	if (input.length <= maxLength) return input;
	const slice = input.slice(0, maxLength - 1);
	const lastSpace = slice.lastIndexOf(" ");
	const cut = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice;
	return `${cut.trimEnd()}…`;
}

/**
 * Find the N nearest gemeenten by Euclidean distance on lat/lng. Falls back to
 * alphabetical neighbours if the slug has no coordinates. Used voor
 * "Buurgemeenten"-cross-links op elke regio-page (rapport 05 §5.2A).
 */
export function getAdjacentGemeenten(
	currentSlug: string,
	allGemeenten: Gemeente[],
	limit = 3,
): Gemeente[] {
	const all = allGemeenten.filter((g) => g.slug !== currentSlug);
	const currentCoords = GEMEENTE_COORDS[currentSlug];
	if (!currentCoords) {
		// Fallback: alphabetical neighbours (stable, deterministic).
		const sorted = [...all].sort((a, b) => a.name.localeCompare(b.name, "nl"));
		const idx = sorted.findIndex((g) => g.slug.localeCompare(currentSlug, "nl") > 0);
		const start = idx === -1 ? 0 : idx;
		return sorted.slice(start, start + limit);
	}
	const [lat, lng] = currentCoords;
	const withDistance = all
		.map((g) => {
			const c = GEMEENTE_COORDS[g.slug];
			if (!c) return null;
			const dLat = c[0] - lat;
			const dLng = c[1] - lng;
			return { gemeente: g, distance: dLat * dLat + dLng * dLng };
		})
		.filter((x): x is { gemeente: Gemeente; distance: number } => x !== null)
		.sort((a, b) => a.distance - b.distance);
	return withDistance.slice(0, limit).map((x) => x.gemeente);
}
