import { describe, expect, it } from "vitest";
import {
	COMMUNITY_COLORS,
	COUNTRY_FLAG_SVG,
	COUNTRY_LABELS,
	REACTION_ORDER,
	REPORT_STATUS_TOKENS,
	SPACING,
	THREAD_STATUS_TOKENS,
} from "./community-tokens";

describe("community-tokens", () => {
	it("exposes brand primary color as #0C7ABF (matches brand style guide)", () => {
		expect(COMMUNITY_COLORS.brand.primary).toBe("#0C7ABF");
		expect(COMMUNITY_COLORS.bg.page).toBe("#FAFAF8");
	});

	it("has status tokens with non-empty labels for every status", () => {
		for (const [key, token] of Object.entries(THREAD_STATUS_TOKENS)) {
			expect(token.label, `thread status ${key}`).toBeTruthy();
			expect(token.className).toMatch(/border|bg|text/);
		}
		for (const [key, token] of Object.entries(REPORT_STATUS_TOKENS)) {
			expect(token.label, `report status ${key}`).toBeTruthy();
		}
	});

	it("serves NL + BE flags as inline SVG (Twemoji-style, not OS-emoji)", () => {
		expect(COUNTRY_FLAG_SVG.nl).toContain("<svg");
		expect(COUNTRY_FLAG_SVG.nl).toContain("</svg>");
		expect(COUNTRY_FLAG_SVG.be).toContain("<svg");
		// NL has the three Dutch stripe-colors
		expect(COUNTRY_FLAG_SVG.nl).toContain("#AE1C28");
		expect(COUNTRY_FLAG_SVG.nl).toContain("#21468B");
		// BE has the three Belgian stripes
		expect(COUNTRY_FLAG_SVG.be).toContain("#000000");
		expect(COUNTRY_FLAG_SVG.be).toContain("#FAE042");
		expect(COUNTRY_FLAG_SVG.be).toContain("#ED2939");
	});

	it("labels NL/BE in Dutch", () => {
		expect(COUNTRY_LABELS.nl).toBe("Nederland");
		expect(COUNTRY_LABELS.be).toBe("België");
	});

	it("REACTION_ORDER has exactly 6 entries in the brief-04 order", () => {
		expect(REACTION_ORDER).toEqual([
			"interesse",
			"samenwerken",
			"vraag",
			"tip",
			"lokaal",
			"bedankt",
		]);
	});

	it("SPACING tokens provide responsive rhythm", () => {
		expect(SPACING.threadList).toMatch(/space-y-3/);
		expect(SPACING.threadList).toMatch(/sm:space-y-4/);
		expect(SPACING.commentList).toMatch(/space-y-6/);
	});
});
