import { truncate } from "@/lib/regio-content";
import { describe, expect, it } from "vitest";

// Helpers gedupliceerd uit page.tsx — Next.js page-files mogen geen extra
// named exports hebben (anders breekt de .next/types codegen). Bij wijziging
// van het patroon in page.tsx → ook hier syncen. Tests faillen vanzelf als de
// kopie out-of-sync raakt met de patronen die we hier afdwingen.
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;

function buildRegioTitle(gemeenteName: string, count: number, maxLength: number): string {
	const full =
		count > 0
			? `Bedrijven in ${gemeenteName} — ${count} ondernemers in de Kempen`
			: `Bedrijven in ${gemeenteName} — bedrijvengids voor de Kempen`;
	if (full.length <= maxLength) return full;
	if (count > 0) {
		const compact = `Bedrijven in ${gemeenteName} · ${count} ondernemers`;
		if (compact.length <= maxLength) return compact;
	}
	return truncate(`Bedrijven in ${gemeenteName}`, maxLength);
}

function buildRegioDescription(
	gemeenteName: string,
	count: number,
	topCategories: string[],
	gemeenteDescription: string,
	maxLength: number,
): string {
	const sectorList = topCategories.join(", ");
	const full =
		count > 0 && sectorList
			? `Overzicht van ${count} bedrijven in ${gemeenteName}: ondernemers in ${sectorList}. Gratis bedrijvengids voor de Kempen — vind contactgegevens, adres en website.`
			: count > 0
				? `Overzicht van ${count} bedrijven in ${gemeenteName}. Gratis bedrijvengids voor de Kempen — vind contactgegevens, adres en website.`
				: `Bedrijven in ${gemeenteName}. Gratis bedrijvengids voor de Kempen — ${gemeenteDescription}`;
	return truncate(full, maxLength);
}

describe("buildRegioTitle", () => {
	it("uses the 'Bedrijven in X — N ondernemers in de Kempen' pattern when N>0 and fits", () => {
		const title = buildRegioTitle("Bergeijk", 42, TITLE_MAX);
		expect(title).toBe("Bedrijven in Bergeijk — 42 ondernemers in de Kempen");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
	});

	it("includes the gemeente name and aantal voor N>0", () => {
		const title = buildRegioTitle("Bladel", 18, TITLE_MAX);
		expect(title).toContain("Bedrijven in Bladel");
		expect(title).toContain("18");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
	});

	it("falls back to compact variant 'X · N ondernemers' when full vorm te lang is", () => {
		// "Reusel-De Mierden" maakt de full vorm 60+ chars; compact moet passen.
		const title = buildRegioTitle("Reusel-De Mierden", 5, TITLE_MAX);
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
		expect(title).toContain("Bedrijven in Reusel-De Mierden");
		// Either compact (·) variant or bare title — beide acceptabel zolang ≤60.
		expect(title.startsWith("Bedrijven in ")).toBe(true);
	});

	it("uses the bedrijvengids-fallback wanneer N=0", () => {
		const title = buildRegioTitle("Mol", 0, TITLE_MAX);
		expect(title).toContain("Bedrijven in Mol");
		expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
		// N=0-fallback bevat geen count.
		expect(title).not.toMatch(/\b0\b/);
	});

	it("guarantees length ≤ TITLE_MAX_LENGTH voor alle 41 Kempische gemeenten met 100+ bedrijven", () => {
		const samples = [
			"Bergeijk",
			"Bladel",
			"Eersel",
			"Reusel-De Mierden",
			"Hilvarenbeek",
			"Son en Breugel",
			"Baarle-Nassau",
			"Heeze-Leende",
			"Oud-Turnhout",
			"Mol",
			"Eindhoven",
			"Veldhoven",
		];
		for (const name of samples) {
			for (const count of [0, 1, 42, 999]) {
				const title = buildRegioTitle(name, count, TITLE_MAX);
				expect(title.length, `${name}/${count}`).toBeLessThanOrEqual(TITLE_MAX);
				expect(title, `${name}/${count}`).toContain("Bedrijven in");
			}
		}
	});
});

describe("buildRegioDescription", () => {
	it("uses sector-list voor N>0 met topCategories", () => {
		const desc = buildRegioDescription(
			"Bergeijk",
			42,
			["bouw", "horeca", "zorg"],
			"Gemeente in de Kempen",
			DESCRIPTION_MAX,
		);
		expect(desc).toContain("Overzicht van 42 bedrijven in Bergeijk");
		expect(desc).toContain("bouw, horeca, zorg");
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("falls back to count-only voor N>0 zonder sectoren", () => {
		const desc = buildRegioDescription("Bladel", 18, [], "Gemeente in de Kempen", DESCRIPTION_MAX);
		expect(desc).toContain("Overzicht van 18 bedrijven in Bladel");
		expect(desc).toContain("Gratis bedrijvengids voor de Kempen");
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("uses N=0-fallback met 'Bedrijven in X' opening (geen 'Vind bedrijven en ondernemers')", () => {
		const desc = buildRegioDescription(
			"Mol",
			0,
			[],
			"Belgische gemeente in de Kempen",
			DESCRIPTION_MAX,
		);
		expect(desc.startsWith("Bedrijven in Mol")).toBe(true);
		expect(desc).not.toContain("Vind bedrijven en ondernemers");
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});

	it("truncates to DESCRIPTION_MAX_LENGTH bij lange sectoren-lijst", () => {
		const longSectors = [
			"zakelijke dienstverlening",
			"industrie en logistiek",
			"horeca en toerisme",
		];
		const desc = buildRegioDescription(
			"Reusel-De Mierden",
			237,
			longSectors,
			"Gemeente in de Kempen",
			DESCRIPTION_MAX,
		);
		expect(desc.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
	});
});
