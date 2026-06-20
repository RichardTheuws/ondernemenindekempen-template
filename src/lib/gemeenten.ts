import { db } from "@/lib/db";
import { gemeenten as gemeentenTable } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export interface Gemeente {
	slug: string;
	name: string;
	province: string;
	country: "NL" | "BE";
	description: string;
	dorpen: string[];
}

/**
 * Get all active gemeenten from the database.
 * Falls back to empty array if table doesn't exist yet.
 */
export function getGemeenten(): Gemeente[] {
	try {
		const rows = db.select().from(gemeentenTable).where(eq(gemeentenTable.status, "active")).all();

		return rows.map((r) => ({
			slug: r.slug,
			name: r.name,
			province: r.province,
			country: r.country as "NL" | "BE",
			description: r.description,
			dorpen: r.dorpen as string[],
		}));
	} catch {
		// Table doesn't exist yet — return empty
		return [];
	}
}

/**
 * Backward-compatible export. All pages use this as the primary data source.
 * Now reads from DB instead of hardcoded array.
 */
export const GEMEENTEN: Gemeente[] = getGemeenten();

/**
 * Build a lookup map from city/village name (lowercase) to gemeente slug.
 */
export function buildCityToGemeenteMap(): Map<string, string> {
	const map = new Map<string, string>();
	for (const g of getGemeenten()) {
		for (const dorp of g.dorpen) {
			map.set(dorp.toLowerCase(), g.slug);
		}
	}
	return map;
}

/**
 * Find a gemeente by slug.
 */
export function getGemeenteBySlug(slug: string): Gemeente | undefined {
	try {
		const row = db.select().from(gemeentenTable).where(eq(gemeentenTable.slug, slug)).get();

		if (!row) return undefined;

		return {
			slug: row.slug,
			name: row.name,
			province: row.province,
			country: row.country as "NL" | "BE",
			description: row.description,
			dorpen: row.dorpen as string[],
		};
	} catch {
		return undefined;
	}
}

/**
 * Determine country for a city name based on gemeenten data.
 */
export function getCountryForCity(city: string): "NL" | "BE" {
	const lower = city?.toLowerCase() ?? "";
	const gemeenten = getGemeenten();
	const be = gemeenten.filter((g) => g.country === "BE").flatMap((g) => [g.name, ...g.dorpen]);
	return be.some((name) => name.toLowerCase() === lower) ? "BE" : "NL";
}

/**
 * Get all dorpen (lowercased) for a given country.
 * Useful for filtering businesses by country.
 */
export function getDorpenForCountry(country: "NL" | "BE"): string[] {
	return getGemeenten()
		.filter((g) => g.country === country)
		.flatMap((g) => g.dorpen.map((d) => d.toLowerCase()));
}

/**
 * Get all gemeente slugs for a given country.
 * Useful for filtering news/events by country via gemeente_slug.
 */
export function getGemeenteSlugsForCountry(country: "NL" | "BE"): Set<string> {
	return new Set(
		getGemeenten()
			.filter((g) => g.country === country)
			.map((g) => g.slug),
	);
}

/**
 * Get the country for a gemeente slug.
 * Returns null if the gemeente is not found.
 */
export function getCountryForGemeenteSlug(slug: string): "NL" | "BE" | null {
	const g = getGemeenten().find((g) => g.slug === slug);
	return g?.country ?? null;
}
