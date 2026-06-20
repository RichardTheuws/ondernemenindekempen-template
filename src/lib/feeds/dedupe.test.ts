import { describe, expect, it } from "vitest";
import { makeTitleSignature } from "./dedupe";

describe("makeTitleSignature", () => {
	it("returns empty string for null/undefined/empty input", () => {
		expect(makeTitleSignature(null)).toBe("");
		expect(makeTitleSignature(undefined)).toBe("");
		expect(makeTitleSignature("")).toBe("");
		expect(makeTitleSignature("   ")).toBe("");
	});

	it("strips leestekens, lowercases, removes whitespace", () => {
		expect(makeTitleSignature("Ziekenhuizen overspoeld door griepgolf!")).toBe(
			"ziekenhuizenoverspoelddoorgriepgolf",
		);
		expect(makeTitleSignature("Hoe gaat het met de ondernemer?")).toBe("hoegaathetmetdeondernemer");
	});

	it("collapses formatting variations to the same signature (DPG / Nieuwe Oogst case)", () => {
		// Same article published by ED, BD, BN DeStem with cosmetic variation:
		const a = makeTitleSignature("Boer Jan stopt na 40 jaar");
		const b = makeTitleSignature("Boer Jan stopt na 40 jaar.");
		const c = makeTitleSignature("BOER JAN STOPT NA 40 JAAR");
		expect(a).toBe(b);
		expect(a).toBe(c);
	});

	it("caps signature at 60 characters for very long titles", () => {
		const longTitle = "a".repeat(200);
		const sig = makeTitleSignature(longTitle);
		expect(sig.length).toBe(60);
		expect(sig).toBe("a".repeat(60));
	});

	it("retains digits", () => {
		expect(makeTitleSignature("Top 10 ondernemers van 2026!")).toBe("top10ondernemersvan2026");
	});

	it("handles unicode punctuation (em-dash, smart quotes)", () => {
		const sig = makeTitleSignature("Het nieuws \u2014 \u201cfantastisch\u201d \u2014 vandaag");
		// em-dash and smart quotes are punctuation/symbols → stripped
		expect(sig).toBe("hetnieuwsfantastischvandaag");
	});
});
