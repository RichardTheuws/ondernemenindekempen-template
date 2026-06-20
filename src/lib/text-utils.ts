/**
 * Strip HTML tags and decode common HTML entities from a string.
 * Used as a safety net at render time for feed content that may contain raw HTML.
 */
export function stripHtml(html: string): string {
	return (
		html
			.replace(/<[^>]+>/g, "")
			.replace(/&amp;/g, "&")
			.replace(/&lt;/g, "<")
			.replace(/&gt;/g, ">")
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/&apos;/g, "'")
			.replace(/&nbsp;/g, " ")
			// Decode numeric entities (&#8217; -> ', &#8211; -> -, etc.)
			.replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number.parseInt(code, 10)))
			// Decode hex entities (&#x2019; -> ')
			.replace(/&#x([0-9a-fA-F]+);/g, (_m, code) => String.fromCharCode(Number.parseInt(code, 16)))
			.replace(/\s+/g, " ")
			.trim()
	);
}

/**
 * Clean a feed item description for display:
 * 1. Strip any remaining HTML tags
 * 2. Remove "Type: Xxx | " prefixes added by scrapers (e.g. "Type: Nieuws | ", "Type: Opleiding | ")
 */
export function cleanFeedText(text: string): string {
	let cleaned = stripHtml(text);
	// Remove "Type: ... | " prefix (greedy up to first " | ")
	cleaned = cleaned.replace(/^Type:\s*[^|]+\|\s*/i, "");
	return cleaned;
}

/**
 * Generate a URL-safe slug from a title string.
 * Strips non-alphanumeric chars, collapses whitespace/dashes, truncates to 80 chars.
 */
export function generateSlug(title: string): string {
	return title
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, "")
		.replace(/\s+/g, "-")
		.replace(/-+/g, "-")
		.slice(0, 80);
}
