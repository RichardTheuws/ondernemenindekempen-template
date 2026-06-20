import type { Gemeente } from "@/lib/gemeenten";
import { GEMEENTE_COORDS, getAdjacentGemeenten, truncate } from "@/lib/regio-content";
import { describe, expect, it } from "vitest";

describe("truncate", () => {
	it("returns the input when it already fits within maxLength", () => {
		expect(truncate("hallo", 10)).toBe("hallo");
		expect(truncate("hallo", 5)).toBe("hallo");
	});

	it("truncates at the last word boundary when one is reasonably close", () => {
		const result = truncate("Ondernemen in Reusel-De Mierden bedrijvengids", 30);
		expect(result.length).toBeLessThanOrEqual(30);
		expect(result.endsWith("…")).toBe(true);
		// Should not chop mid-word for the visible part.
		expect(result).not.toMatch(/\w$/);
	});

	it("falls back to hard-cut when no word boundary is available in the cut zone", () => {
		const result = truncate("AAAAAAAAAAAAAAAAAAAA", 10);
		expect(result.length).toBe(10);
		expect(result.endsWith("…")).toBe(true);
	});

	it("preserves uniqueness — two different inputs produce different outputs at same maxLength", () => {
		const a = truncate("Ondernemen in Bergeijk — bedrijvengids", 25);
		const b = truncate("Ondernemen in Veldhoven — bedrijvengids", 25);
		expect(a).not.toBe(b);
	});
});

describe("getAdjacentGemeenten", () => {
	const sample: Gemeente[] = [
		{
			slug: "bergeijk",
			name: "Bergeijk",
			province: "Noord-Brabant",
			country: "NL",
			description: "",
			dorpen: ["Bergeijk"],
		},
		{
			slug: "eersel",
			name: "Eersel",
			province: "Noord-Brabant",
			country: "NL",
			description: "",
			dorpen: ["Eersel"],
		},
		{
			slug: "valkenswaard",
			name: "Valkenswaard",
			province: "Noord-Brabant",
			country: "NL",
			description: "",
			dorpen: ["Valkenswaard"],
		},
		{
			slug: "turnhout",
			name: "Turnhout",
			province: "Antwerpen",
			country: "BE",
			description: "",
			dorpen: ["Turnhout"],
		},
		{
			slug: "westerlo",
			name: "Westerlo",
			province: "Antwerpen",
			country: "BE",
			description: "",
			dorpen: ["Westerlo"],
		},
	];

	it("returns the requested number of nearest gemeenten by Euclidean distance", () => {
		const adjacent = getAdjacentGemeenten("bergeijk", sample, 3);
		expect(adjacent).toHaveLength(3);
		// Bergeijk -> Eersel + Valkenswaard zijn dichterbij dan Turnhout/Westerlo
		const slugs = adjacent.map((g) => g.slug);
		expect(slugs).toContain("eersel");
		expect(slugs).toContain("valkenswaard");
	});

	it("excludes the current gemeente from results", () => {
		const adjacent = getAdjacentGemeenten("bergeijk", sample, 5);
		expect(adjacent.map((g) => g.slug)).not.toContain("bergeijk");
	});

	it("falls back to alphabetical when slug has no coordinates", () => {
		const unknown: Gemeente[] = [
			...sample,
			{
				slug: "fictief",
				name: "Fictief",
				province: "X",
				country: "NL",
				description: "",
				dorpen: ["Fictief"],
			},
		];
		const adjacent = getAdjacentGemeenten("fictief", unknown, 3);
		expect(adjacent).toHaveLength(3);
		// Should return some gemeenten — exact ordering depends on alphabetical fallback.
		expect(adjacent.every((g) => g.slug !== "fictief")).toBe(true);
	});

	it("respects the limit parameter", () => {
		expect(getAdjacentGemeenten("bergeijk", sample, 1)).toHaveLength(1);
		expect(getAdjacentGemeenten("bergeijk", sample, 2)).toHaveLength(2);
	});

	it("produces different neighbours for different gemeenten — variation guarantee", () => {
		const a = getAdjacentGemeenten("bergeijk", sample, 2).map((g) => g.slug);
		const b = getAdjacentGemeenten("turnhout", sample, 2).map((g) => g.slug);
		expect(a).not.toEqual(b);
	});
});

describe("GEMEENTE_COORDS dataset", () => {
	it("contains coordinates for both Dutch and Belgian Kempen-key gemeenten", () => {
		expect(GEMEENTE_COORDS.bergeijk).toBeDefined();
		expect(GEMEENTE_COORDS.veldhoven).toBeDefined();
		expect(GEMEENTE_COORDS.turnhout).toBeDefined();
		expect(GEMEENTE_COORDS.westerlo).toBeDefined();
	});

	it("each entry is a [lat, lng] tuple in the Kempen-region range", () => {
		for (const [slug, coords] of Object.entries(GEMEENTE_COORDS)) {
			expect(coords).toHaveLength(2);
			const [lat, lng] = coords;
			// Kempen ligt rond 51° NB en 4-5,5° OL.
			expect(lat, `${slug} lat`).toBeGreaterThan(51);
			expect(lat, `${slug} lat`).toBeLessThan(52);
			expect(lng, `${slug} lng`).toBeGreaterThan(4);
			expect(lng, `${slug} lng`).toBeLessThan(6);
		}
	});
});
