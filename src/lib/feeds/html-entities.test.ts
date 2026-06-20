import { describe, expect, it } from "vitest";
import { decodeHtmlEntities } from "./html-entities";

describe("decodeHtmlEntities", () => {
	it("decodes numeric decimal entities (curly quotes)", () => {
		expect(decodeHtmlEntities("&#8216;hello&#8217;")).toBe("\u2018hello\u2019");
	});

	it("decodes numeric hex entities", () => {
		expect(decodeHtmlEntities("&#x2014;break&#x2014;")).toBe("\u2014break\u2014");
	});

	it("decodes common named entities", () => {
		expect(decodeHtmlEntities("AT&amp;T &mdash; &ldquo;quoted&rdquo;")).toBe(
			"AT&T \u2014 \u201Cquoted\u201D",
		);
	});

	it("leaves unknown named entities unchanged", () => {
		expect(decodeHtmlEntities("&unknown; &amp;")).toBe("&unknown; &");
	});

	it("returns input untouched when no & present", () => {
		const input = "no entities here";
		expect(decodeHtmlEntities(input)).toBe(input);
	});

	it("handles real RSS title example", () => {
		const input = "Elektrisch passagiersvliegtuig: &#8216;We zijn iets conservatiever&#8217;";
		expect(decodeHtmlEntities(input)).toBe(
			"Elektrisch passagiersvliegtuig: \u2018We zijn iets conservatiever\u2019",
		);
	});

	it("decodes empty string", () => {
		expect(decodeHtmlEntities("")).toBe("");
	});

	it("leaves out-of-range numeric entities unchanged (no RangeError)", () => {
		expect(decodeHtmlEntities("&#999999999;")).toBe("&#999999999;");
		expect(decodeHtmlEntities("&#x110000;")).toBe("&#x110000;");
		expect(decodeHtmlEntities("&#0;")).toBe("\u0000");
	});
});
