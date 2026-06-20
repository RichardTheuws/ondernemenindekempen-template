import { describe, expect, it } from "vitest";
import { type DigestData, composeDigest, escapeHtml } from "../weekly-digest";

const empty: DigestData = { events: [], businesses: [], articles: [] };

const full: DigestData = {
	events: [
		{
			title: "Netwerkborrel",
			slug: "borrel-1",
			startDate: new Date("2026-06-03T18:00:00Z"),
			location: "Bladel",
		},
		{
			title: "Workshop AI",
			slug: "ai-1",
			startDate: new Date("2026-06-10T09:00:00Z"),
			location: null,
		},
	],
	businesses: [
		{ name: "Acme BV", slug: "acme", city: "Eersel" },
		{ name: "Bakkerij Jansen", slug: "jansen", city: null },
	],
	articles: [{ title: "KOR-regeling 2026", slug: "kor-2026", excerpt: "Wat verandert er?" }],
};

describe("escapeHtml", () => {
	it('escapet &, <, > en "', () => {
		expect(escapeHtml('A & B <c> "d"')).toBe("A &amp; B &lt;c&gt; &quot;d&quot;");
	});
});

describe("composeDigest", () => {
	it("bouwt alle secties met links en telt correct", () => {
		const d = composeDigest(full);
		expect(d.counts).toEqual({ events: 2, businesses: 2, articles: 1 });
		expect(d.subject).toBe("De Kempen deze week — 2 activiteiten, 2 nieuwe bedrijven");
		expect(d.bodyHtml).toContain("/evenementen/borrel-1");
		expect(d.bodyHtml).toContain("/bedrijvengids/acme");
		expect(d.bodyHtml).toContain("/kennisbank/kor-2026");
		expect(d.bodyHtml).toContain("Agenda — de komende twee weken");
		expect(d.bodyHtml).toContain("Nieuw in de gids");
		expect(d.bodyHtml).toContain("Uit de kennisbank");
		// CTA altijd aanwezig
		expect(d.bodyHtml).toContain("/profiel-claimen");
	});

	it("toont locatie alleen als die er is", () => {
		const d = composeDigest(full);
		expect(d.bodyHtml).toContain("· Bladel");
	});

	it("laat lege secties weg en gebruikt de generieke subject", () => {
		const d = composeDigest(empty);
		expect(d.counts).toEqual({ events: 0, businesses: 0, articles: 0 });
		expect(d.subject).toBe("De Kempen deze week — Ondernemen in de Kempen");
		expect(d.bodyHtml).not.toContain("Agenda — de komende twee weken");
		expect(d.bodyHtml).not.toContain("Nieuw in de gids");
		expect(d.bodyHtml).not.toContain("Uit de kennisbank");
		// intro + cta blijven
		expect(d.bodyHtml).toContain("/profiel-claimen");
	});

	it("enkelvoud 'activiteit' bij precies 1 event", () => {
		const d = composeDigest({ ...empty, events: [full.events[0]] });
		expect(d.subject).toBe("De Kempen deze week — 1 activiteit");
	});
});
