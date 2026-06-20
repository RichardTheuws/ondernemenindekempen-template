import { describe, expect, it } from "vitest";
import { isPressType, recipientCategory, recipientGreeting } from "./recipient";

describe("isPressType", () => {
	it("treats journalistic types as press", () => {
		for (const t of ["dagblad", "weekblad", "omroep", "online", "magazine"]) {
			expect(isPressType(t)).toBe(true);
		}
	});

	it("treats associations and municipalities as non-press", () => {
		expect(isPressType("organisatie")).toBe(false);
		expect(isPressType("gemeente")).toBe(false);
	});

	it("treats unknown types as non-press", () => {
		expect(isPressType("onbekend")).toBe(false);
	});
});

describe("recipientCategory", () => {
	it("maps types to coarse categories", () => {
		expect(recipientCategory("dagblad")).toBe("pers");
		expect(recipientCategory("online")).toBe("pers");
		expect(recipientCategory("organisatie")).toBe("vereniging");
		expect(recipientCategory("gemeente")).toBe("gemeente");
	});
});

describe("recipientGreeting", () => {
	it("addresses press without a name as redactie", () => {
		expect(recipientGreeting("dagblad", "Eindhovens Dagblad")).toBe(
			"Geachte redactie van Eindhovens Dagblad,",
		);
	});

	it("addresses a named press contact personally and formally", () => {
		expect(recipientGreeting("online", "Frankwatching", "Tineke Pauw")).toBe(
			"Geachte Tineke Pauw,",
		);
	});

	it("never calls an association a redactie — this is the bug being fixed", () => {
		const greeting = recipientGreeting("organisatie", "Veldhoven Verbindt");
		expect(greeting).toBe("Beste bestuur van Veldhoven Verbindt,");
		expect(greeting).not.toContain("redactie");
	});

	it("addresses a named association contact warmly", () => {
		expect(recipientGreeting("organisatie", "Veldhoven Verbindt", "Bianca Kuijpers")).toBe(
			"Beste Bianca Kuijpers,",
		);
	});

	it("addresses a municipality as the communications department", () => {
		const greeting = recipientGreeting("gemeente", "Gemeente Bladel");
		expect(greeting).toBe("Geachte communicatieafdeling van Gemeente Bladel,");
		expect(greeting).not.toContain("redactie");
	});

	it("addresses a named municipality contact personally", () => {
		expect(recipientGreeting("gemeente", "Gemeente Bladel", "Jan Janssen")).toBe(
			"Geachte Jan Janssen,",
		);
	});

	it("ignores blank contact names and falls back to the organisation form", () => {
		expect(recipientGreeting("dagblad", "ED", "   ")).toBe("Geachte redactie van ED,");
	});
});
