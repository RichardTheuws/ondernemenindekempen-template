import { describe, expect, it } from "vitest";
import { extractFaqsFromMarkdown } from "./faq-extractor";

describe("extractFaqsFromMarkdown", () => {
	it("extracts standard Veelgestelde vragen section with 3 questions", () => {
		const md = `# Title

Some intro paragraph.

## Inleiding

Background text.

## Veelgestelde vragen

### Wat is X?

Antwoord op X met een paar zinnen.

### Hoe doe je Y?

Antwoord op Y. Met meerdere paragrafen.

Tweede paragraaf hier.

### Waarom Z?

Korte uitleg over Z.
`;
		const faqs = extractFaqsFromMarkdown(md);
		expect(faqs).toHaveLength(3);
		expect(faqs[0]).toEqual({
			question: "Wat is X?",
			answer: "Antwoord op X met een paar zinnen.",
		});
		expect(faqs[1].question).toBe("Hoe doe je Y?");
		expect(faqs[1].answer).toContain("Antwoord op Y");
		expect(faqs[1].answer).toContain("Tweede paragraaf");
		expect(faqs[2].question).toBe("Waarom Z?");
	});

	it("detects alternative FAQ heading variants", () => {
		const variants = [
			"## FAQ\n\n### Q1?\n\nA1.\n",
			"## faq\n\n### Q1?\n\nA1.\n",
			"## Vragen en antwoorden\n\n### Q1?\n\nA1.\n",
			"## Veelgestelde vragen van Kempische starters\n\n### Q1?\n\nA1.\n",
		];
		for (const md of variants) {
			const faqs = extractFaqsFromMarkdown(md);
			expect(faqs, `failed for: ${md.split("\n")[0]}`).toHaveLength(1);
			expect(faqs[0].question).toBe("Q1?");
			expect(faqs[0].answer).toBe("A1.");
		}
	});

	it("returns empty array when no FAQ section present", () => {
		const md = `# Article

## Inleiding

Tekst.

## Conclusie

Meer tekst.
`;
		expect(extractFaqsFromMarkdown(md)).toEqual([]);
	});

	it("returns empty array when FAQ section has zero H3 questions", () => {
		const md = `## Veelgestelde vragen

Een paragraaf zonder vragen.

Nog een paragraaf.
`;
		expect(extractFaqsFromMarkdown(md)).toEqual([]);
	});

	it("skips questions without an answer", () => {
		const md = `## FAQ

### Vraag zonder antwoord?

### Vraag met antwoord?

Hier komt het antwoord.
`;
		const faqs = extractFaqsFromMarkdown(md);
		expect(faqs).toHaveLength(1);
		expect(faqs[0].question).toBe("Vraag met antwoord?");
	});

	it("strips markdown formatting from answers", () => {
		const md = `## Veelgestelde vragen

### Wat is een **vetgedrukte** vraag?

Hier staat **bold** en *italic* en een [link naar KvK](https://kvk.nl) en \`code\`.

:::tip Pro tip
Dit moet weg uit het antwoord want het is een callout.
:::

En een lijst:
- Eerste item
- Tweede item
- Derde item
`;
		const faqs = extractFaqsFromMarkdown(md);
		expect(faqs).toHaveLength(1);
		expect(faqs[0].question).toBe("Wat is een vetgedrukte vraag?");
		expect(faqs[0].answer).not.toMatch(/\*\*/);
		expect(faqs[0].answer).not.toMatch(/:::/);
		expect(faqs[0].answer).not.toMatch(/^[-*]/);
		expect(faqs[0].answer).toContain("bold");
		expect(faqs[0].answer).toContain("italic");
		expect(faqs[0].answer).toContain("link naar KvK");
		expect(faqs[0].answer).not.toContain("https://kvk.nl");
		expect(faqs[0].answer).toContain("Eerste item");
		expect(faqs[0].answer).not.toContain("Pro tip");
	});

	it("truncates to maximum of 10 questions", () => {
		const questions = Array.from(
			{ length: 15 },
			(_, i) => `### Vraag ${i + 1}?\n\nAntwoord ${i + 1}.`,
		);
		const md = `## Veelgestelde vragen\n\n${questions.join("\n\n")}\n`;
		const faqs = extractFaqsFromMarkdown(md);
		expect(faqs).toHaveLength(10);
		expect(faqs[0].question).toBe("Vraag 1?");
		expect(faqs[9].question).toBe("Vraag 10?");
	});

	it("ignores H2 sections appearing after the FAQ section", () => {
		const md = `## Inleiding

Intro tekst.

## Veelgestelde vragen

### Q1?

A1 tekst.

### Q2?

A2 tekst.

## Conclusie

### Sub-heading in conclusie

Dit mag NIET als FAQ-vraag tellen.

## Bronnen

### Nog een sub

Ook niet.
`;
		const faqs = extractFaqsFromMarkdown(md);
		expect(faqs).toHaveLength(2);
		expect(faqs.map((f) => f.question)).toEqual(["Q1?", "Q2?"]);
	});

	it("handles empty or invalid input gracefully", () => {
		expect(extractFaqsFromMarkdown("")).toEqual([]);
		expect(extractFaqsFromMarkdown("just text no markdown")).toEqual([]);
		// @ts-expect-error testing runtime safety
		expect(extractFaqsFromMarkdown(null)).toEqual([]);
		// @ts-expect-error testing runtime safety
		expect(extractFaqsFromMarkdown(undefined)).toEqual([]);
	});

	it("does not treat inline references to 'veelgestelde vragen' as section headings", () => {
		const md = `## Marketing tips

Een chatbot kan veelgestelde vragen beantwoorden op je website.

### Sub-onderwerp

Tekst.
`;
		expect(extractFaqsFromMarkdown(md)).toEqual([]);
	});
});
