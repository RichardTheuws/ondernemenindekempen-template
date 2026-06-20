import { describe, expect, it } from "vitest";
import {
	buildCatGemeenteCollectionPageSchema,
	buildCatGemeenteDescription,
	buildCatGemeenteTitle,
} from "./category-gemeente-helpers";

const TITLE_MAX = 60;
const DESC_MAX = 155;

describe("buildCatGemeenteTitle", () => {
	it("genereert intent-matching title bij N>0 binnen 60 chars", () => {
		const title = buildCatGemeenteTitle("Horeca", "Veldhoven", 12, TITLE_MAX);
		expect(title).toBe("Horeca in Veldhoven — 12 bedrijven");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
	});

	it("valt terug op compacte variant bij te lange combinatie", () => {
		// Lange categorie-naam + gemeente: "Horeca/catering/sport en recreatie in Veldhoven — 28 bedrijven"
		// (62 chars) past niet → compact via "·".
		const title = buildCatGemeenteTitle(
			"Horeca/catering/sport en recreatie",
			"Veldhoven",
			28,
			TITLE_MAX,
		);
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
		// Compact variant moet count behouden — anders verlies van intent-signaal.
		expect(title).toContain("28");
		expect(title).toContain("Veldhoven");
	});

	it("genereert fallback title bij N=0", () => {
		const title = buildCatGemeenteTitle("Industrie", "Bladel", 0, TITLE_MAX);
		expect(title).toBe("Industrie in Bladel — bedrijvengids Kempen");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
	});

	it("respecteert maxLength bij N=0 én lange gemeentenaam (Reusel-De Mierden)", () => {
		// "Horeca/catering/sport en recreatie in Reusel-De Mierden — bedrijvengids Kempen"
		// past niet in 60 → minimal fallback.
		const title = buildCatGemeenteTitle(
			"Horeca/catering/sport en recreatie",
			"Reusel-De Mierden",
			0,
			TITLE_MAX,
		);
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
		expect(title).toContain("Reusel-De Mierden");
	});
});

describe("buildCatGemeenteDescription", () => {
	it("genereert description met count + categorie + gemeente bij N>0", () => {
		const desc = buildCatGemeenteDescription("Horeca", "Veldhoven", 12, DESC_MAX);
		expect(desc).toContain("12 bedrijven");
		expect(desc).toContain("horeca");
		expect(desc).toContain("Veldhoven");
		expect(desc).toContain("Kempen");
		expect(desc.length).toBeLessThanOrEqual(DESC_MAX);
	});

	it("valt terug op generieke beschrijving bij N=0", () => {
		const desc = buildCatGemeenteDescription("Industrie", "Bladel", 0, DESC_MAX);
		expect(desc).toContain("industrie");
		expect(desc).toContain("Bladel");
		expect(desc).toContain("Kempen");
		expect(desc.length).toBeLessThanOrEqual(DESC_MAX);
	});

	it("truncate bij combinaties die over de DESCRIPTION_MAX_LENGTH gaan", () => {
		const desc = buildCatGemeenteDescription(
			"Horeca/catering/sport en recreatie",
			"Reusel-De Mierden",
			42,
			DESC_MAX,
		);
		expect(desc.length).toBeLessThanOrEqual(DESC_MAX);
	});
});

describe("buildCatGemeenteCollectionPageSchema", () => {
	it("bouwt CollectionPage JSON-LD met ItemList van top-10", () => {
		const businesses = Array.from({ length: 15 }, (_, i) => ({
			slug: `bedrijf-${i + 1}`,
			name: `Bedrijf ${i + 1}`,
		}));
		const schema = buildCatGemeenteCollectionPageSchema({
			categoryName: "Horeca",
			gemeenteName: "Veldhoven",
			categorySlug: "horeca-catering-sport-en-recreatie",
			gemeenteSlug: "veldhoven",
			count: 28,
			siteUrl: "https://www.ondernemenindekempen.nl",
			businesses,
		});
		expect(schema["@type"]).toBe("CollectionPage");
		expect(schema.name).toContain("Horeca in Veldhoven");
		expect(schema.mainEntity["@type"]).toBe("ItemList");
		expect(schema.mainEntity.numberOfItems).toBe(28);
		expect(schema.mainEntity.itemListElement).toHaveLength(10);
		expect(schema.mainEntity.itemListElement[0]).toMatchObject({
			"@type": "ListItem",
			position: 1,
			name: "Bedrijf 1",
			url: "https://www.ondernemenindekempen.nl/bedrijvengids/bedrijf-1",
		});
		expect(schema.about).toHaveLength(2);
		expect(schema.about[0]).toMatchObject({ "@type": "Place", name: "Veldhoven" });
		expect(schema.about[1]).toMatchObject({ "@type": "Thing", name: "Horeca" });
	});
});
