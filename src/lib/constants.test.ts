import { describe, expect, it } from "vitest";
import { SITE_URL, hreflangAlternates } from "./constants";

describe("SITE_URL", () => {
	it("is the canonical www host over https", () => {
		expect(SITE_URL).toBe("https://www.ondernemenindekempen.nl");
	});
});

describe("hreflangAlternates", () => {
	it("sets canonical to the given root-relative path", () => {
		expect(hreflangAlternates("/regio/bergeijk").canonical).toBe("/regio/bergeijk");
	});

	it("declares nl-NL, nl-BE, nl and x-default all pointing to the same path", () => {
		const { languages } = hreflangAlternates("/categorie/horeca/bladel");
		expect(languages).toEqual({
			"nl-NL": "/categorie/horeca/bladel",
			"nl-BE": "/categorie/horeca/bladel",
			nl: "/categorie/horeca/bladel",
			"x-default": "/categorie/horeca/bladel",
		});
	});

	it("mirrors the homepage self-referential strategy (every variant === canonical)", () => {
		const result = hreflangAlternates("/bedrijvengids/voorbeeld");
		for (const url of Object.values(result.languages)) {
			expect(url).toBe(result.canonical);
		}
	});
});
