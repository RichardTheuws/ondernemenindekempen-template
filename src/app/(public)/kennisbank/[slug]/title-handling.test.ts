import {
	KENNISBANK_BRAND_SUFFIX,
	KENNISBANK_BRAND_SUFFIX_BUDGET,
	buildKennisbankTitle,
} from "@/lib/kennisbank-title";
import { describe, expect, it } from "vitest";

describe("buildKennisbankTitle", () => {
	it("budget constant is 34 chars (60 SERP budget - 26 char suffix)", () => {
		expect(KENNISBANK_BRAND_SUFFIX_BUDGET).toBe(34);
		expect(KENNISBANK_BRAND_SUFFIX.length).toBe(26);
	});

	it("returns raw string for 30-char title (under budget, layout-template adds suffix)", () => {
		const title = "Kort artikel over de Kempen XX"; // 30 chars
		expect(title.length).toBe(30);
		expect(buildKennisbankTitle(title)).toBe(title);
	});

	it("returns raw string at exact 34-char boundary (no absolute)", () => {
		const padded = "Wat is de Kempen? Korte intro".padEnd(34, "x");
		expect(padded.length).toBe(34);
		expect(buildKennisbankTitle(padded)).toBe(padded);
	});

	it("returns absolute for 35-char title (one over boundary)", () => {
		const title = "x".repeat(35);
		expect(title.length).toBe(35);
		expect(buildKennisbankTitle(title)).toEqual({ absolute: title });
	});

	it("returns absolute for a real 90-char kennisbank title", () => {
		const title = "Wat is de Kempen? Geografie, gemeenten en geschiedenis uitgelegd"; // 64 chars
		// Boost to 90 by adding subtitle
		const real = `${title} voor ondernemers`; // 64 + 19 = 83
		const longer = "Algemene voorwaarden ZZP, gratis template + uitleg per clausule (2026)"; // 70 chars
		expect(longer.length).toBeGreaterThan(34);
		expect(buildKennisbankTitle(real)).toEqual({ absolute: real });
		expect(buildKennisbankTitle(longer)).toEqual({ absolute: longer });
	});

	it("returns undefined for empty string (caller falls back to 'Artikel niet gevonden')", () => {
		expect(buildKennisbankTitle("")).toBeUndefined();
		expect(buildKennisbankTitle("   ")).toBeUndefined();
	});

	it("returns undefined for null / undefined input", () => {
		expect(buildKennisbankTitle(null)).toBeUndefined();
		expect(buildKennisbankTitle(undefined)).toBeUndefined();
	});

	it("avoids double-appending brand-suffix when DB-title already ends with it", () => {
		const title = `Iets${KENNISBANK_BRAND_SUFFIX}`;
		expect(buildKennisbankTitle(title)).toEqual({ absolute: title });
	});

	it("trims whitespace before applying the budget rule", () => {
		const title = "  Kort artikel  ";
		expect(buildKennisbankTitle(title)).toBe("Kort artikel");
	});
});
