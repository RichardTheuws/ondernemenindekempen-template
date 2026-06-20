import { Marked } from "marked";

// Markdown → HTML renderer voor gastpost-previews.
//
// Input komt uit outreach_gastposts.article_body, geschreven door admin
// (Richard). Geen user-input, dus aanvaardbaar risico zonder zware
// DOMPurify-pipeline. Wel een minimale safety-strip om per ongeluk
// ingeplakte <script>/<iframe>/on*-handlers te neutraliseren.
//
// Raw HTML in markdown wordt doorgelaten (figure/img/picture/div voor
// rijke layouts). De sanitize-pass strip alle bekende XSS-vectoren:
// script/iframe/object/embed/style/link/meta tags, event-handlers
// (on*=), javascript:/data:text/html-URLs.
//
// Upgrade-pad: bij user-facing markdown-input (forum, comments) → switch
// naar isomorphic-dompurify of vergelijkbaar. Niet voor v1.

const marked = new Marked({
	gfm: true,
	breaks: false,
});

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\r?\n/;
const DANGEROUS_TAGS_RE = /<(script|iframe|object|embed|style)\b[^>]*>[\s\S]*?<\/\1>/gi;
const SELF_CLOSING_DANGEROUS_RE = /<(script|iframe|object|embed|style|link|meta)\b[^>]*\/?>/gi;
const EVENT_HANDLER_RE = /\son[a-z]+\s*=\s*(?:(['"])[^'"]*\1|\S+)/gi;
const JAVASCRIPT_HREF_RE = /\b(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi;
// data:text/html en data:application/javascript zijn ook XSS-vectoren.
// data:image/* blijft toegestaan (base64-images).
const DATA_HTML_HREF_RE = /\b(href|src)\s*=\s*(['"])\s*data:(?!image\/)[^'"]*\2/gi;

function stripFrontmatter(md: string): string {
	return md.replace(FRONTMATTER_RE, "");
}

function sanitize(html: string): string {
	return html
		.replace(DANGEROUS_TAGS_RE, "")
		.replace(SELF_CLOSING_DANGEROUS_RE, "")
		.replace(EVENT_HANDLER_RE, "")
		.replace(JAVASCRIPT_HREF_RE, '$1="#"')
		.replace(DATA_HTML_HREF_RE, '$1="#"');
}

export function renderArticleMarkdown(md: string): string {
	const body = stripFrontmatter(md.trim());
	const rawHtml = marked.parse(body, { async: false }) as string;
	return sanitize(rawHtml);
}
