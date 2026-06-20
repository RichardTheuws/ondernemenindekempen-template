/**
 * Minimale markdown → safe HTML renderer voor forum-posts.
 *
 * Sprint 2 scope: we hebben (nog) geen remark/rehype in de dependency-tree
 * en TipTap zit pas in Sprint 4 (UI). Dit is GEEN volledige markdown-parser
 * — het biedt het minimum dat het backend-handler-path nodig heeft:
 *
 *   - HTML-escape van alle user input (default-deny)
 *   - Dubbele newline → `</p><p>` (paragraph-split)
 *   - Enkele newline → `<br>`
 *   - `@username` → `<a href="/profiel/<slug>" class="mention">@username</a>`
 *   - Auto-link plain http(s):// URLs naar `<a rel="nofollow noopener ugc" target="_blank">`
 *
 * Rationale: elke POST moet ergens een `body_html` in de DB zetten. Tot
 * Sprint 4 TipTap heeft geïmplementeerd, levert deze helper een
 * behoud-bare HTML-render die in Sprint 4 naar full-markdown-render kan
 * worden ge-upgraded zonder schema-verandering (kolom blijft `body_html`,
 * alleen wat erin komt wordt rijker).
 *
 * Bewust géén markdown-syntax (geen ** bold **, geen ## headings): de UI
 * heeft die pas bij TipTap. Een user die markdown tikt ziet letterlijke
 * asterisks — dat is expliciet beter dan een halfwerkende parser.
 *
 * Sanitization-model: allowlist via hand-crafted escape. We nemen NOOIT
 * HTML van de user over (ook niet `<em>`). De `@mention` en `autolink`
 * producers bouwen zelf de <a>-tags, met gecontroleerde attributen.
 */

const URL_RE = /https?:\/\/[^\s<>"')]+/g;
const MENTION_RE = /(^|[\s(])@([a-z0-9][a-z0-9\-]{2,59})\b/gi;
const MAX_BODY_LENGTH = 20000; // matches forum_threads CHECK

/**
 * Escape HTML-special characters (default-deny). Consistent met
 * `escapeHtml()` uit notifications.ts maar lokaal om circulaire import te
 * voorkomen.
 */
export function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

/**
 * Render een forum/comment body naar veilige HTML. Input wordt niet als
 * markdown geparst (zie file-header); alleen escape + paragraphing + mention
 * + autolink.
 *
 * Returns `{ html, mentions }` — de mentions-lijst is genormaliseerd
 * (lowercase, uniek) en klaar voor DB-lookup.
 */
export function renderBodyMarkdown(body: string): { html: string; mentions: string[] } {
	const truncated = body.slice(0, MAX_BODY_LENGTH);
	const mentions = new Set<string>();

	// Stap 1: escape alles.
	let out = escapeHtml(truncated);

	// Stap 2: vervang escaped @mentions met <a>-tags. We werken op de escaped
	// string zodat een user die `<script>` tikt niet alsnog HTML krijgt.
	out = out.replace(MENTION_RE, (_match, lead: string, uname: string) => {
		const lower = uname.toLowerCase();
		mentions.add(lower);
		return `${lead}<a class="mention" data-username="${lower}">@${escapeHtml(uname)}</a>`;
	});

	// Stap 3: autolink plain URLs (na escape — `<` en `>` zijn al escaped).
	out = out.replace(URL_RE, (url) => {
		// Trim trailing punctuation (., ?, !, )) — die horen vaak bij de zin.
		let u = url;
		let trailing = "";
		while (/[.!?,)]$/.test(u)) {
			trailing = u.slice(-1) + trailing;
			u = u.slice(0, -1);
		}
		const href = escapeHtml(u);
		return `<a href="${href}" rel="nofollow noopener ugc" target="_blank">${href}</a>${trailing}`;
	});

	// Stap 4: paragraph-split. \n\n+ → nieuwe <p>, enkele \n → <br>.
	const paragraphs = out
		.split(/\n{2,}/)
		.map((p) => p.trim())
		.filter((p) => p.length > 0)
		.map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`);

	return {
		html: paragraphs.join("\n"),
		mentions: [...mentions],
	};
}

/**
 * Genereer een 200-woorden excerpt voor thread-lijsten en publieke preview.
 * HTML-arm, platte tekst.
 */
export function generateExcerpt(body: string, maxWords = 200): string {
	const plain = body.replace(/\r/g, "").replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
	const words = plain.split(" ").filter(Boolean);
	if (words.length <= maxWords) return plain;
	return `${words.slice(0, maxWords).join(" ")}…`;
}

/**
 * Slugify een titel voor thread-URL. Lowercase, a-z0-9 + streepjes, max 80
 * tekens. Valt terug op `thread-<ts>` als de titel geen a-z0-9 karakters
 * heeft (bijvoorbeeld alleen emoji).
 */
export function slugifyTitle(title: string): string {
	const slug = title
		.toLowerCase()
		.normalize("NFD")
		// Strip combining-diacritic marks (U+0300–U+036F). Using an alternation
		// over the per-code-point range avoids Biome's `noMisleadingCharacterClass`
		// (which fires on character-class ranges that mix base + combining marks).
		.replace(
			// biome-ignore lint/suspicious/noMisleadingCharacterClass: explicit combining-mark strip after NFD — each character in the class is a pure combining mark by Unicode spec.
			/[\u0300-\u036f]/g,
			"",
		)
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80);
	return slug || `thread-${Math.floor(Date.now() / 1000)}`;
}

/**
 * Sha256 van genormaliseerde body, voor spam-burst detection (§4.14).
 * Lowercase + whitespace-gecollapseerd, zonder URL-unieke tokens.
 */
export function normalizeBodyForHash(body: string): string {
	return body
		.toLowerCase()
		.replace(/https?:\/\/\S+/g, "")
		.replace(/\s+/g, " ")
		.trim();
}
