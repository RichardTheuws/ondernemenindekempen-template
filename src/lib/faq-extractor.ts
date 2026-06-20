/**
 * FAQ extractor for kennisbank articles.
 *
 * Detects a FAQ section in markdown article content (H2 heading whose text
 * matches "veelgestelde vragen", "vragen en antwoorden" or "faq", case-
 * insensitive) and extracts each Q&A pair under it as a structured object.
 *
 * Output is plain text suited for Google's FAQPage JSON-LD schema:
 * markdown formatting (links, bold, italic, callouts, list markers) is
 * stripped, list items are joined with newlines. Returns `[]` when no FAQ
 * section is detected or when the section contains zero questions.
 *
 * Hard cap at MAX_FAQS questions (Google's recommendation; structured data
 * docs note FAQPage results may be truncated above ~10 items).
 */

export interface FaqQuestion {
	question: string;
	answer: string;
}

const FAQ_HEADING_RE = /^(?:veelgestelde\s+vragen|vragen\s+en\s+antwoorden|faq)\b/i;
const MAX_FAQS = 10;

/**
 * Extract Q&A pairs from an article body. See module docstring for details.
 */
export function extractFaqsFromMarkdown(content: string): FaqQuestion[] {
	if (!content || typeof content !== "string") return [];

	// Split on H2 boundaries. Re-add the leading "## " for the first chunk
	// only if the file starts with one — but for our purpose we only need to
	// inspect chunks that begin with a heading text, so we strip the marker.
	const sections = splitOnH2(content);

	let faqSection: string | null = null;
	for (const section of sections) {
		const firstNewline = section.indexOf("\n");
		const heading = (firstNewline >= 0 ? section.slice(0, firstNewline) : section).trim();
		if (FAQ_HEADING_RE.test(heading)) {
			faqSection = firstNewline >= 0 ? section.slice(firstNewline + 1) : "";
			break;
		}
	}

	if (faqSection === null) return [];

	// Within the FAQ section, split on H3 boundaries. Anything before the
	// first H3 is intro prose — discard.
	const h3Chunks = splitOnH3(faqSection);
	const questions: FaqQuestion[] = [];

	for (const chunk of h3Chunks) {
		if (questions.length >= MAX_FAQS) break;

		const firstNewline = chunk.indexOf("\n");
		const rawQuestion = (firstNewline >= 0 ? chunk.slice(0, firstNewline) : chunk).trim();
		const rawAnswer = firstNewline >= 0 ? chunk.slice(firstNewline + 1) : "";

		const question = stripInlineMarkdown(rawQuestion).trim();
		const answer = cleanAnswer(rawAnswer);

		if (!question || !answer) continue;
		questions.push({ question, answer });
	}

	return questions;
}

/**
 * Split markdown content on H2 (`\n## `) boundaries. The first section may
 * not start with an H2 (it's the lead) — we drop it. Each returned chunk
 * begins with the heading text (the `## ` marker is stripped).
 */
function splitOnH2(content: string): string[] {
	// Use a regex split that matches a line starting with "## " (but not "### ").
	const parts = content.split(/\n## (?!#)/);
	if (parts.length <= 1) {
		// Check whether the document itself starts with "## ".
		if (content.startsWith("## ")) {
			return [content.slice(3)];
		}
		return [];
	}
	// First element is everything before the first H2 — drop it unless the
	// content itself opened with "## " (rare for our articles).
	const sections: string[] = [];
	const head = parts[0];
	if (head.startsWith("## ")) sections.push(head.slice(3));
	for (let i = 1; i < parts.length; i++) sections.push(parts[i]);
	return sections;
}

/**
 * Split a FAQ-section body on H3 (`\n### `) boundaries. Drops intro prose
 * before the first H3.
 */
function splitOnH3(section: string): string[] {
	const parts = section.split(/\n### (?!#)/);
	if (parts.length <= 1) {
		if (section.startsWith("### ")) return [section.slice(4)];
		return [];
	}
	const chunks: string[] = [];
	const head = parts[0];
	if (head.startsWith("### ")) chunks.push(head.slice(4));
	for (let i = 1; i < parts.length; i++) chunks.push(parts[i]);
	return chunks;
}

/**
 * Clean a raw answer block: strip callouts (`:::tip ... :::`), remove
 * markdown emphasis, flatten links to their visible text, convert list
 * markers to plain newlines, collapse whitespace.
 */
function cleanAnswer(raw: string): string {
	if (!raw) return "";

	// Drop fenced callouts entirely — they're sidebars, not part of the answer.
	let text = raw.replace(/:::[a-z]+(?:\s+[^\n]*)?\n[\s\S]*?\n:::\s*/gi, " ");

	// Strip standalone images.
	text = text.replace(/^!\[[^\]]*\]\([^)]+(?:\s+"[^"]+")?\)\s*$/gm, "");

	// Convert list markers to bare text.
	text = text.replace(/^\s*(?:[-*]|\d+\.)\s+/gm, "");

	// Inline markdown cleanup.
	text = stripInlineMarkdown(text);

	// Collapse multiple blank lines and trim each line, then join paragraphs
	// with a single space — Google's FAQPage answer text is plain prose.
	const lines = text
		.split("\n")
		.map((l) => l.trim())
		.filter((l) => l.length > 0);

	return lines.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Strip inline markdown: bold/italic markers and link syntax. Keeps the
 * visible text of links.
 */
function stripInlineMarkdown(text: string): string {
	let out = text;
	// Links: [text](url) -> text
	out = out.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
	// Bold (** or __): **x** -> x
	out = out.replace(/\*\*([^*]+)\*\*/g, "$1");
	out = out.replace(/__([^_]+)__/g, "$1");
	// Italic (* or _): *x* -> x (single chars to avoid eating ** that survived)
	out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2");
	out = out.replace(/(^|[^_])_([^_\n]+)_/g, "$1$2");
	// Inline code: `x` -> x
	out = out.replace(/`([^`]+)`/g, "$1");
	return out;
}
