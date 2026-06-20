/**
 * Pure helpers voor /categorie/[slug]/[gemeente] combo-pages.
 *
 * Eigen helpers (geen import van category-helpers.ts) omdat Team Q parallel werkt
 * aan /categorie/[slug]. Bij eventuele overlap mergen we later.
 *
 * Intent-matching titel + description geeft 5-15× CTR-uplift op pos 8-12-ranking
 * combo-URLs (zie GSC-data 18 mei 2026: horeca/veldhoven pos 8.04, industrie/bladel
 * pos 8.88, vervoer/bladel pos 8.74).
 *
 * Helpers worden buiten de Next.js page-file gehouden — Next-types-codegen breekt
 * op extra named exports vanuit page.tsx (zie regio-content.ts referentie-pattern).
 */

import { truncate } from "@/lib/regio-content";

/**
 * Build the <title> tag voor /categorie/[slug]/[gemeente]. Pure helper —
 * gebruik `title: { absolute: ... }` in `generateMetadata` om dubbele brand-suffix
 * te vermijden. Patroon match't intent "X in Y" met bedrijfscount.
 *
 * Progressive fallback bij te lange combinaties (bijv. lange categorie-naam +
 * Reusel-De Mierden):
 *  - N>0 normaal: "{Categorie} in {Gemeente} — {N} bedrijven"
 *  - N>0 compact: "{Categorie} in {Gemeente} · {N}"
 *  - N>0 minimum: "{Categorie} in {Gemeente}" (truncated)
 *  - N=0:        "{Categorie} in {Gemeente} — bedrijvengids Kempen"
 */
export function buildCatGemeenteTitle(
	categoryName: string,
	gemeenteName: string,
	count: number,
	maxLength: number,
): string {
	if (count > 0) {
		const full = `${categoryName} in ${gemeenteName} — ${count} bedrijven`;
		if (full.length <= maxLength) return full;
		const compact = `${categoryName} in ${gemeenteName} · ${count}`;
		if (compact.length <= maxLength) return compact;
		return truncate(`${categoryName} in ${gemeenteName}`, maxLength);
	}
	const fallback = `${categoryName} in ${gemeenteName} — bedrijvengids Kempen`;
	if (fallback.length <= maxLength) return fallback;
	return truncate(`${categoryName} in ${gemeenteName}`, maxLength);
}

/**
 * Build the <meta name="description"> voor /categorie/[slug]/[gemeente]. Pure
 * helper. Bouwt op count + categorie + gemeente; valt terug op generieke
 * fallback bij N=0. Verbruikt categoryName lowercased voor leesbaarheid.
 */
export function buildCatGemeenteDescription(
	categoryName: string,
	gemeenteName: string,
	count: number,
	maxLength: number,
): string {
	const categoryLower = categoryName.toLowerCase();
	const full =
		count > 0
			? `Overzicht van ${count} bedrijven in de categorie ${categoryLower} in ${gemeenteName} (Kempen). Gratis bedrijvengids — contactgegevens, adres en website.`
			: `Bedrijven in de categorie ${categoryLower} in ${gemeenteName} (Kempen). Gratis bedrijvengids voor de hele regio.`;
	return truncate(full, maxLength);
}

/**
 * Build the CollectionPage schema voor /categorie/[slug]/[gemeente]. Pure helper
 * — geen DB-access, neemt de al-opgehaalde top-N businesses als argument.
 *
 * Verschilt van Team Q's /categorie/[slug] CollectionPage: name + description
 * verwijzen naar de gemeente-context en `about` linkt expliciet de Place + Thing.
 * Dit versterkt entity-disambiguation in zoekresultaten (rapport 05 §4.3).
 */
export interface CollectionPageBusinessItem {
	slug: string;
	name: string;
}

export function buildCatGemeenteCollectionPageSchema(args: {
	categoryName: string;
	gemeenteName: string;
	categorySlug: string;
	gemeenteSlug: string;
	count: number;
	siteUrl: string;
	businesses: CollectionPageBusinessItem[];
}) {
	const { categoryName, gemeenteName, categorySlug, gemeenteSlug, count, siteUrl, businesses } =
		args;
	const pageUrl = `${siteUrl}/categorie/${categorySlug}/${gemeenteSlug}`;
	return {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		name: `${categoryName} in ${gemeenteName} — bedrijvengids Kempen`,
		url: pageUrl,
		description: `Overzicht van ${count} bedrijven in de categorie ${categoryName.toLowerCase()} in ${gemeenteName}, onderdeel van de Kempen.`,
		about: [
			{
				"@type": "Place",
				name: gemeenteName,
				url: `${siteUrl}/regio/${gemeenteSlug}`,
			},
			{
				"@type": "Thing",
				name: categoryName,
				url: `${siteUrl}/categorie/${categorySlug}`,
			},
		],
		mainEntity: {
			"@type": "ItemList",
			name: `${categoryName} in ${gemeenteName}`,
			numberOfItems: count,
			itemListElement: businesses.slice(0, 10).map((b, i) => ({
				"@type": "ListItem",
				position: i + 1,
				url: `${siteUrl}/bedrijvengids/${b.slug}`,
				name: b.name,
			})),
		},
	};
}
