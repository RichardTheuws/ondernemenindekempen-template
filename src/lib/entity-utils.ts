import { db } from "@/lib/db";
import { associations, businesses, gemeenten as gemeentenTable } from "@/lib/db/schema";
import { getCountryForCity } from "@/lib/gemeenten";
import { eq, inArray } from "drizzle-orm";

/**
 * Resolve the display name for an entity (business, association, or gemeente).
 * Single lookup — use getEntityNames() for batch operations to avoid N+1 queries.
 */
export function getEntityName(entityType: string, entityId: number): string {
	if (entityType === "business") {
		const b = db
			.select({ name: businesses.name })
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get();
		return b?.name ?? "Onbekend bedrijf";
	}
	if (entityType === "association") {
		const a = db
			.select({ name: associations.name })
			.from(associations)
			.where(eq(associations.id, entityId))
			.get();
		return a?.name ?? "Onbekende vereniging";
	}
	if (entityType === "gemeente") {
		const g = db
			.select({ name: gemeentenTable.name })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.id, entityId))
			.get();
		return g?.name ? `Gemeente ${g.name}` : "Onbekende gemeente";
	}
	return "Onbekend";
}

/**
 * Batch lookup: resolve display names for multiple entities in 3 queries max (one per type).
 * Returns a Map keyed by "entityType:entityId" → name string.
 */
export function getEntityNames(
	items: Array<{ entityType: string; entityId: number }>,
): Map<string, string> {
	const result = new Map<string, string>();

	// Group ids by type
	const businessIds = new Set<number>();
	const associationIds = new Set<number>();
	const gemeenteIds = new Set<number>();

	for (const item of items) {
		if (item.entityType === "business") businessIds.add(item.entityId);
		else if (item.entityType === "association") associationIds.add(item.entityId);
		else if (item.entityType === "gemeente") gemeenteIds.add(item.entityId);
	}

	// Batch fetch businesses
	if (businessIds.size > 0) {
		const rows = db
			.select({ id: businesses.id, name: businesses.name })
			.from(businesses)
			.where(inArray(businesses.id, [...businessIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.name]));
		for (const id of businessIds) {
			result.set(`business:${id}`, map.get(id) ?? "Onbekend bedrijf");
		}
	}

	// Batch fetch associations
	if (associationIds.size > 0) {
		const rows = db
			.select({ id: associations.id, name: associations.name })
			.from(associations)
			.where(inArray(associations.id, [...associationIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.name]));
		for (const id of associationIds) {
			result.set(`association:${id}`, map.get(id) ?? "Onbekende vereniging");
		}
	}

	// Batch fetch gemeenten
	if (gemeenteIds.size > 0) {
		const rows = db
			.select({ id: gemeentenTable.id, name: gemeentenTable.name })
			.from(gemeentenTable)
			.where(inArray(gemeentenTable.id, [...gemeenteIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.name]));
		for (const id of gemeenteIds) {
			const name = map.get(id);
			result.set(`gemeente:${id}`, name ? `Gemeente ${name}` : "Onbekende gemeente");
		}
	}

	return result;
}

/**
 * Resolve the country for an entity based on its type and id.
 * Single lookup — use getEntityCountries() for batch operations.
 */
export function getEntityCountry(entityType: string, entityId: number): "NL" | "BE" | null {
	if (entityType === "gemeente") {
		const g = db
			.select({ country: gemeentenTable.country })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.id, entityId))
			.get();
		return (g?.country as "NL" | "BE") ?? null;
	}
	if (entityType === "business") {
		const b = db
			.select({ city: businesses.city })
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get();
		return b?.city ? getCountryForCity(b.city) : null;
	}
	if (entityType === "association") {
		const a = db
			.select({ section: associations.section })
			.from(associations)
			.where(eq(associations.id, entityId))
			.get();
		if (!a) return null;
		if (a.section === "lokaal-be") return "BE";
		if (a.section === "lokaal-nl") return "NL";
		return null;
	}
	return null;
}

/**
 * Batch lookup: resolve countries for multiple entities in 3 queries max.
 * Returns a Map keyed by "entityType:entityId" → country or null.
 */
export function getEntityCountries(
	items: Array<{ entityType: string; entityId: number }>,
): Map<string, "NL" | "BE" | null> {
	const result = new Map<string, "NL" | "BE" | null>();

	const businessIds = new Set<number>();
	const associationIds = new Set<number>();
	const gemeenteIds = new Set<number>();

	for (const item of items) {
		if (item.entityType === "business") businessIds.add(item.entityId);
		else if (item.entityType === "association") associationIds.add(item.entityId);
		else if (item.entityType === "gemeente") gemeenteIds.add(item.entityId);
	}

	// Batch fetch gemeente countries
	if (gemeenteIds.size > 0) {
		const rows = db
			.select({ id: gemeentenTable.id, country: gemeentenTable.country })
			.from(gemeentenTable)
			.where(inArray(gemeentenTable.id, [...gemeenteIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.country as "NL" | "BE"]));
		for (const id of gemeenteIds) {
			result.set(`gemeente:${id}`, map.get(id) ?? null);
		}
	}

	// Batch fetch business cities → resolve country
	if (businessIds.size > 0) {
		const rows = db
			.select({ id: businesses.id, city: businesses.city })
			.from(businesses)
			.where(inArray(businesses.id, [...businessIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.city]));
		for (const id of businessIds) {
			const city = map.get(id);
			result.set(`business:${id}`, city ? getCountryForCity(city) : null);
		}
	}

	// Batch fetch association sections → resolve country
	if (associationIds.size > 0) {
		const rows = db
			.select({ id: associations.id, section: associations.section })
			.from(associations)
			.where(inArray(associations.id, [...associationIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.section]));
		for (const id of associationIds) {
			const section = map.get(id);
			if (!section) {
				result.set(`association:${id}`, null);
			} else if (section === "lokaal-be") {
				result.set(`association:${id}`, "BE");
			} else if (section === "lokaal-nl") {
				result.set(`association:${id}`, "NL");
			} else {
				result.set(`association:${id}`, null);
			}
		}
	}

	return result;
}

/**
 * Resolve gemeente name by slug. Single lookup.
 */
export function getGemeenteName(slug: string | null): string | null {
	if (!slug) return null;
	const g = db
		.select({ name: gemeentenTable.name })
		.from(gemeentenTable)
		.where(eq(gemeentenTable.slug, slug))
		.get();
	return g?.name ?? null;
}

/**
 * Batch lookup: resolve slugs for multiple entities in 3 queries max (one per type).
 * Returns a Map keyed by "entityType:entityId" → slug string.
 */
export function getEntitySlugs(
	items: Array<{ entityType: string; entityId: number }>,
): Map<string, string> {
	const result = new Map<string, string>();

	// Group ids by type
	const businessIds = new Set<number>();
	const associationIds = new Set<number>();
	const gemeenteIds = new Set<number>();

	for (const item of items) {
		if (item.entityType === "business") businessIds.add(item.entityId);
		else if (item.entityType === "association") associationIds.add(item.entityId);
		else if (item.entityType === "gemeente") gemeenteIds.add(item.entityId);
	}

	// Batch fetch business slugs
	if (businessIds.size > 0) {
		const rows = db
			.select({ id: businesses.id, slug: businesses.slug })
			.from(businesses)
			.where(inArray(businesses.id, [...businessIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.slug]));
		for (const id of businessIds) {
			const slug = map.get(id);
			if (slug) result.set(`business:${id}`, slug);
		}
	}

	// Batch fetch association slugs
	if (associationIds.size > 0) {
		const rows = db
			.select({ id: associations.id, slug: associations.slug })
			.from(associations)
			.where(inArray(associations.id, [...associationIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.slug]));
		for (const id of associationIds) {
			const slug = map.get(id);
			if (slug) result.set(`association:${id}`, slug);
		}
	}

	// Batch fetch gemeente slugs
	if (gemeenteIds.size > 0) {
		const rows = db
			.select({ id: gemeentenTable.id, slug: gemeentenTable.slug })
			.from(gemeentenTable)
			.where(inArray(gemeentenTable.id, [...gemeenteIds]))
			.all();
		const map = new Map(rows.map((r) => [r.id, r.slug]));
		for (const id of gemeenteIds) {
			const slug = map.get(id);
			if (slug) result.set(`gemeente:${id}`, slug);
		}
	}

	return result;
}

/**
 * Batch lookup: resolve gemeente names by slugs in 1 query.
 * Returns a Map keyed by slug → name string.
 */
export function getGemeenteNames(slugs: string[]): Map<string, string> {
	const unique = [...new Set(slugs.filter(Boolean))];
	if (unique.length === 0) return new Map();

	const rows = db
		.select({ slug: gemeentenTable.slug, name: gemeentenTable.name })
		.from(gemeentenTable)
		.where(inArray(gemeentenTable.slug, unique))
		.all();

	return new Map(rows.map((r) => [r.slug, r.name]));
}
