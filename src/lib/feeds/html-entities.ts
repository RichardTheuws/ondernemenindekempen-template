// Decode HTML entities (named + numeric decimal + numeric hex) in feed text.
// fast-xml-parser only decodes the 5 XML entities; RSS payloads frequently
// contain &#8216; / ' / &amp; etc. inside titles and descriptions.

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	rsquo: "\u2019",
	lsquo: "\u2018",
	rdquo: "\u201D",
	ldquo: "\u201C",
	hellip: "\u2026",
	mdash: "\u2014",
	ndash: "\u2013",
	bull: "\u2022",
	middot: "\u00B7",
	euro: "\u20AC",
	pound: "\u00A3",
	copy: "\u00A9",
	reg: "\u00AE",
	trade: "\u2122",
	deg: "\u00B0",
	laquo: "\u00AB",
	raquo: "\u00BB",
};

// String.fromCodePoint throws RangeError when cp > 0x10FFFF or < 0; an
// uncaught throw inside a .replace() callback would kill the whole feed parse.
function toCodePoint(code: string, radix: number): string | null {
	const cp = Number.parseInt(code, radix);
	if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) return null;
	return String.fromCodePoint(cp);
}

export function decodeHtmlEntities(text: string): string {
	if (!text || text.indexOf("&") === -1) return text;

	return text
		.replace(/&#x([0-9a-fA-F]+);/g, (_, code) => toCodePoint(code, 16) ?? _)
		.replace(/&#(\d+);/g, (_, code) => toCodePoint(code, 10) ?? _)
		.replace(/&([a-zA-Z]+);/g, (match, name) => NAMED_ENTITIES[name] ?? match);
}
