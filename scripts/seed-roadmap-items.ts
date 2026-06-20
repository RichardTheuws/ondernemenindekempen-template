/**
 * Seed roadmap items from docs/roadmap/master-list.md.
 *
 * - Parses every YAML block (delimited by ```yaml fences) in the master-list.
 * - Skips `whatsapp-business-bot` per product decision.
 * - Adds an extra `character-female-variant` item that is not in the source
 *   document.
 * - Maps Dutch pillar labels to the schema enum values.
 * - Computes a stable `priority_order` so Community + Leden show first.
 *
 * Idempotent: upserts by `slug` so it is safe to run multiple times. The
 * `vote_count_cached` is intentionally NOT touched on update — votes that
 * came in between seeds must survive.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Pillar label (Dutch) → schema enum value.
const PILLAR_MAP: Record<string, string> = {
	Profielen: "profielen",
	"Leden-features": "leden",
	Leden: "leden",
	Community: "community",
	Content: "content",
	"Zoeken & vinden": "zoeken",
	Communicatie: "communicatie",
	"Data & inzicht": "data",
	Data: "data",
	Platform: "platform",
};

// Pillar order for priority computation. Lower number = higher in list.
const PILLAR_PRIORITY: Record<string, number> = {
	community: 1,
	leden: 2,
	profielen: 3,
	communicatie: 4,
	content: 5,
	zoeken: 6,
	data: 7,
	platform: 8,
};

const VALID_AUDIENCE = new Set([
	"visitor",
	"claimed_business",
	"association_owner",
	"member",
	"admin",
	"all",
]);
const VALID_COMPLEXITY = new Set(["S", "M", "L", "XL"]);
const VALID_STATUS = new Set(["idea", "planned", "in_progress", "live", "archived"]);

interface ParsedItem {
	slug: string;
	title: string;
	pillarLabel: string;
	description: string;
	audience: string;
	complexity: string;
	status: string;
}

/**
 * Minimal YAML parser tailored to the master-list format. Each block is a
 * flat mapping; values are unquoted single-line strings except for fields we
 * don't use (dependencies / value_prop / notes / privacy_impact /
 * estimated_users) which we ignore here. Multi-line values are read up to the
 * next "key: " line at column 0.
 */
function parseYamlBlock(block: string): Record<string, string> {
	const out: Record<string, string> = {};
	const lines = block.split("\n");
	let currentKey: string | null = null;
	let currentValue = "";
	const flush = () => {
		if (currentKey !== null) {
			out[currentKey] = currentValue.trim();
		}
	};
	for (const raw of lines) {
		// A new key starts at column 0 with `word: …`. Indented lines are
		// continuations of the previous value.
		const match = raw.match(/^([a-z_][a-z0-9_]*): ?(.*)$/i);
		if (match) {
			flush();
			currentKey = match[1];
			currentValue = match[2];
		} else if (currentKey !== null) {
			currentValue += ` ${raw.trim()}`;
		}
	}
	flush();
	return out;
}

function parseMasterList(markdown: string): ParsedItem[] {
	const blocks: string[] = [];
	const fence = /```yaml\n([\s\S]*?)```/g;
	let m: RegExpExecArray | null;
	// biome-ignore lint/suspicious/noAssignInExpressions: standard regex iteration
	while ((m = fence.exec(markdown)) !== null) {
		blocks.push(m[1]);
	}

	const items: ParsedItem[] = [];
	for (const block of blocks) {
		const fields = parseYamlBlock(block);
		if (!fields.slug || !fields.title || !fields.pillar) continue;

		items.push({
			slug: fields.slug,
			title: fields.title,
			pillarLabel: fields.pillar,
			description: fields.description ?? "",
			audience: fields.audience ?? "all",
			complexity: fields.complexity ?? "M",
			status: fields.status ?? "idea",
		});
	}
	return items;
}

function mapPillar(label: string): string {
	const mapped = PILLAR_MAP[label];
	if (!mapped) {
		throw new Error(`Onbekende pillar-label: "${label}"`);
	}
	return mapped;
}

function annotateDescription(slug: string, description: string): string {
	if (slug === "chatbot-search") {
		return `${description}\n\nNotitie: Afhankelijk van uitbreiding serverinfra voor lokaal LLM-model. Geen externe API zonder eerst die stap.`;
	}
	if (slug === "mobile-app-native") {
		return `${description}\n\nNotitie: Voorwaarde — eerst PWA valideren + server-capaciteit uitbreiden.`;
	}
	return description;
}

const masterListPath = join(process.cwd(), "docs/roadmap/master-list.md");
const markdown = readFileSync(masterListPath, "utf8");
const parsed = parseMasterList(markdown);

console.log(`Parsed ${parsed.length} YAML blocks from master-list.md`);

// Filter and prepare final list.
const finalItems: Array<ParsedItem & { pillarSlug: string; orderInPillar: number }> = [];
const skipSlugs = new Set(["whatsapp-business-bot"]);

const pillarCounters: Record<string, number> = {};

for (const item of parsed) {
	if (skipSlugs.has(item.slug)) continue;

	const pillarSlug = mapPillar(item.pillarLabel);
	const order = pillarCounters[pillarSlug] ?? 0;
	pillarCounters[pillarSlug] = order + 1;
	finalItems.push({ ...item, pillarSlug, orderInPillar: order });
}

// Add the extra character-female-variant item.
{
	const pillarSlug = "platform";
	const order = pillarCounters[pillarSlug] ?? 0;
	pillarCounters[pillarSlug] = order + 1;
	finalItems.push({
		slug: "character-female-variant",
		title: "Vrouwelijke variant van het OidK-karakter",
		pillarLabel: "Platform",
		description:
			"Naast het huidige Streekoudje-portret een vrouwelijke Kempische variant ontwerpen en implementeren, willekeurig of per visitor-hash roterend tonen. Borgt diverser publiek voor het karakter dat de site begroet.",
		audience: "all",
		complexity: "M",
		status: "idea",
		pillarSlug,
		orderInPillar: order,
	});
}

console.log(
	`Prepared ${finalItems.length} items (skipped ${skipSlugs.size}, added 1 extra) for upsert.`,
);

// Validate enums up-front so we fail fast instead of writing partials.
for (const item of finalItems) {
	if (!VALID_AUDIENCE.has(item.audience)) {
		throw new Error(`Item ${item.slug}: ongeldige audience "${item.audience}"`);
	}
	if (!VALID_COMPLEXITY.has(item.complexity)) {
		throw new Error(`Item ${item.slug}: ongeldige complexity "${item.complexity}"`);
	}
	if (!VALID_STATUS.has(item.status)) {
		throw new Error(`Item ${item.slug}: ongeldige status "${item.status}"`);
	}
}

// Upsert. We keep vote_count_cached unchanged on update so existing votes
// survive a re-seed. created_at also unchanged on update; updated_at refreshes.
const nowMs = Date.now();
const insertStmt = db.prepare(`
	INSERT INTO roadmap_items (
		slug, title, description, pillar, audience, complexity, status,
		priority_order, vote_count_cached, created_at, updated_at
	) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
	ON CONFLICT(slug) DO UPDATE SET
		title = excluded.title,
		description = excluded.description,
		pillar = excluded.pillar,
		audience = excluded.audience,
		complexity = excluded.complexity,
		status = excluded.status,
		priority_order = excluded.priority_order,
		updated_at = excluded.updated_at
`);

const existsStmt = db.prepare<[string]>("SELECT 1 FROM roadmap_items WHERE slug = ?");

let inserted = 0;
let updated = 0;

const tx = db.transaction(() => {
	for (const item of finalItems) {
		const wasPresent = existsStmt.get(item.slug);
		const description = annotateDescription(item.slug, item.description);
		const priorityOrder = PILLAR_PRIORITY[item.pillarSlug] * 1000 + item.orderInPillar;

		insertStmt.run(
			item.slug,
			item.title,
			description,
			item.pillarSlug,
			item.audience,
			item.complexity,
			item.status,
			priorityOrder,
			nowMs,
			nowMs,
		);

		if (wasPresent) updated += 1;
		else inserted += 1;
	}
});
tx();

const totalRow = db.prepare("SELECT COUNT(*) AS c FROM roadmap_items").get() as { c: number };
console.log("");
console.log(`Inserted: ${inserted}`);
console.log(`Updated:  ${updated}`);
console.log(`Skipped:  ${skipSlugs.size} (whatsapp-business-bot)`);
console.log(`Total roadmap_items in DB: ${totalRow.c}`);

db.close();
