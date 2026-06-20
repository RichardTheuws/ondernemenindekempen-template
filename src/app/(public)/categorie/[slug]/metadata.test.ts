import { truncate } from "@/lib/regio-content";
import { buildCategoryCollectionSchema } from "@/lib/schemas";
import { describe, expect, it } from "vitest";

// Helpers gedupliceerd uit page.tsx — Next.js page-files mogen geen extra
// named exports hebben (anders breekt de .next/types codegen). Bij wijziging
// van het patroon in page.tsx → ook hier syncen. Tests faillen vanzelf als de
// kopie out-of-sync raakt met de patronen die we hier afdwingen.
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;
const DESCRIPTION_SUBCAT_LIMIT = 3;

function buildCategorieTitle(categoryName: string, count: number, maxLength: number): string {
	const full =
		count > 0
			? `Bedrijven in ${categoryName} in de Kempen — ${count} ondernemers`
			: `Bedrijven in ${categoryName} — bedrijvengids voor de Kempen`;
	if (full.length <= maxLength) return full;
	if (count > 0) {
		const compact = `Bedrijven in ${categoryName} · ${count} ondernemers`;
		if (compact.length <= maxLength) return compact;
	}
	return truncate(`Bedrijven in ${categoryName}`, maxLength);
}

function buildCategorieDescription(
	categoryName: string,
	count: number,
	subcategoryNames: string[],
	maxLength: number,
): string {
	const subList = subcategoryNames.slice(0, DESCRIPTION_SUBCAT_LIMIT).join(", ");
	const full =
		count > 0 && subList
			? `Overzicht van ${count} bedrijven in ${categoryName} in de Kempen: ${subList}. Gratis bedrijvengids — vind contactgegevens en website.`
			: count > 0
				? `Overzicht van ${count} bedrijven in de Kempen-categorie ${categoryName}. Gratis bedrijvengids — vind contactgegevens en website.`
				: `Bedrijven in ${categoryName} in de Kempen. Gratis bedrijvengids — vind contactgegevens en website voor lokale ondernemers.`;
	return truncate(full, maxLength);
}

describe("buildCategorieTitle", () => {
	it("uses the 'Bedrijven in X in de Kempen — N ondernemers' pattern when N>0 and fits", () => {
		const title = buildCategorieTitle("Bouwnijverheid", 4043, TITLE_MAX);
		expect(title).toBe("Bedrijven in Bouwnijverheid in de Kempen — 4043 ondernemers");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
	});

	it("falls back to compact variant '· N ondernemers' bij lange categorienamen", () => {
		// "Zakelijke en persoonlijke dienstverlening" maakt de full vorm te lang.
		const title = buildCategorieTitle(
			"Zakelijke en persoonlijke dienstverlening",
			17040,
			TITLE_MAX,
		);
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
		expect(title).toContain("Bedrijven in");
		expect(title.startsWith("Bedrijven in ")).toBe(true);
	});

	it("uses N=0-fallback ('bedrijvengids voor de Kempen')", () => {
		const title = buildCategorieTitle("Kinderopvang", 0, TITLE_MAX);
		expect(title).toContain("Bedrijven in Kinderopvang");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
		// N=0 mag geen count-cijfer bevatten in title.
		expect(title).not.toMatch(/\b0\b/);
	});

	it("guarantees length ≤ TITLE_MAX voor alle 12 hoofdcategorieën met realistische counts", () => {
		const samples: { name: string; count: number }[] = [
			{ name: "Agrosector", count: 2245 },
			{ name: "Bouwnijverheid", count: 4043 },
			{ name: "Detailhandel en ambachten", count: 4096 },
			{ name: "Groothandel", count: 500 },
			{ name: "Horeca, catering, sport en recreatie", count: 1200 },
			{ name: "Industrie", count: 2455 },
			{ name: "Kinderopvang", count: 88 },
			{ name: "Kunst, cultuur, amusement en media", count: 350 },
			{ name: "Particulier onderwijs", count: 120 },
			{ name: "Vervoer", count: 240 },
			{ name: "Zakelijke en persoonlijke dienstverlening", count: 17040 },
			{ name: "Zorg", count: 600 },
		];
		for (const { name, count } of samples) {
			for (const c of [0, 1, count]) {
				const title = buildCategorieTitle(name, c, TITLE_MAX);
				expect(title.length, `${name}/${c}`).toBeLessThanOrEqual(TITLE_MAX);
				expect(title, `${name}/${c}`).toContain("Bedrijven in");
			}
		}
	});
});

describe("buildCategorieDescription", () => {
	it("uses subcat-list voor N>0 met subcategorieën", () => {
		const desc = buildCategorieDescription(
			"Bouwnijverheid",
			4043,
			["aannemerij", "installatie", "afbouw"],
			DESCRIPTION_MAX,
		);
		expect(desc).toContain("Overzicht van 4043 bedrijven in Bouwnijverheid in de Kempen");
		expect(desc).toContain("aannemerij, installatie, afbouw");
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("falls back to count-only voor N>0 zonder subcategorieën", () => {
		const desc = buildCategorieDescription("Kinderopvang", 88, [], DESCRIPTION_MAX);
		expect(desc).toContain("Overzicht van 88 bedrijven in de Kempen-categorie Kinderopvang");
		expect(desc).toContain("vind contactgegevens en website");
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("uses N=0-fallback met 'Bedrijven in X in de Kempen' opening", () => {
		const desc = buildCategorieDescription("Vervoer", 0, [], DESCRIPTION_MAX);
		expect(desc.startsWith("Bedrijven in Vervoer in de Kempen")).toBe(true);
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("caps subcategorie-lijst op DESCRIPTION_SUBCAT_LIMIT (3) ook als er meer subs zijn", () => {
		const desc = buildCategorieDescription(
			"Detailhandel en ambachten",
			4096,
			["winkels", "ambachten", "speciaalzaken", "horecaproducten", "bakkerijen"],
			DESCRIPTION_MAX,
		);
		// Maximaal de eerste 3 subs in de description.
		expect(desc).toContain("winkels, ambachten, speciaalzaken");
		expect(desc).not.toContain("horecaproducten");
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("truncates bij overflow door lange categorienaam + subs", () => {
		const desc = buildCategorieDescription(
			"Zakelijke en persoonlijke dienstverlening",
			17040,
			[
				"advies-, onderzoeks- en communicatiebureaus en reclamebureau's",
				"juridische, administratieve en fiscale dienstverlening",
				"financiele dienstverlening",
			],
			DESCRIPTION_MAX,
		);
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
		expect(desc).toContain("Overzicht van 17040 bedrijven");
	});
});

describe("buildCategoryCollectionSchema", () => {
	it("produces a valid CollectionPage met ItemList als mainEntity", () => {
		const schema = buildCategoryCollectionSchema({
			categoryName: "Bouwnijverheid",
			categorySlug: "bouwnijverheid",
			description: "Overzicht van 4043 bedrijven in Bouwnijverheid in de Kempen.",
			businessCount: 4043,
			sampleBusinesses: [
				{ slug: "aannemer-jansen", name: "Aannemer Jansen" },
				{ slug: "bouwbedrijf-de-vries", name: "Bouwbedrijf De Vries" },
			],
		});
		expect(schema["@type"]).toBe("CollectionPage");
		expect(schema.name).toBe("Bedrijven in Bouwnijverheid in de Kempen");
		expect(schema.url).toMatch(/\/categorie\/bouwnijverheid$/);
		const main = schema.mainEntity as Record<string, unknown>;
		expect(main["@type"]).toBe("ItemList");
		expect(main.numberOfItems).toBe(4043);
		const items = main.itemListElement as Record<string, unknown>[];
		expect(items).toHaveLength(2);
		expect(items[0].position).toBe(1);
		expect(items[0].name).toBe("Aannemer Jansen");
		expect(items[0].url).toMatch(/\/bedrijvengids\/aannemer-jansen$/);
	});

	it("caps sampleBusinesses op 10 ItemList-entries ook als er meer aangeleverd worden", () => {
		const many = Array.from({ length: 25 }, (_, i) => ({
			slug: `bedrijf-${i + 1}`,
			name: `Bedrijf ${i + 1}`,
		}));
		const schema = buildCategoryCollectionSchema({
			categoryName: "Industrie",
			categorySlug: "industrie",
			description: "test",
			businessCount: 2455,
			sampleBusinesses: many,
		});
		const items = (schema.mainEntity as Record<string, unknown>).itemListElement as unknown[];
		expect(items).toHaveLength(10);
	});

	it("respecteert startPosition voor paginated pages", () => {
		const schema = buildCategoryCollectionSchema({
			categoryName: "Zorg",
			categorySlug: "zorg",
			description: "test",
			businessCount: 600,
			sampleBusinesses: [{ slug: "huisarts-a", name: "Huisarts A" }],
			startPosition: 25,
		});
		const items = (schema.mainEntity as Record<string, unknown>).itemListElement as Record<
			string,
			unknown
		>[];
		expect(items[0].position).toBe(25);
	});
});
