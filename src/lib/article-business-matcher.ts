import { db, sqlite } from "@/lib/db";
import { businessCategories, businesses, categories } from "@/lib/db/schema";
import { and, eq, inArray } from "drizzle-orm";

/**
 * Patterns per article category. A business is a candidate iff any of these
 * substrings (case-insensitive) appears in its tags or short_description.
 * This keeps irrelevant businesses out of the pool before keyword scoring.
 */
const CATEGORY_BUSINESS_PATTERNS: Record<string, string[]> = {
	ai: [
		"ai",
		"automatisering",
		"software",
		"marketing",
		"website",
		"webdesign",
		"webdevelop",
		"digitaal",
		"ict",
		"data",
		"consultancy",
		"advies",
		"coaching",
	],
	digitaal: [
		"website",
		"webdesign",
		"webdevelop",
		"webshop",
		"software",
		"app",
		"ict",
		"hosting",
		"cloud",
		"wordpress",
		"seo",
		"digitaal",
	],
	marketing: [
		"marketing",
		"branding",
		"communicatie",
		"reclame",
		"drukwerk",
		"design",
		"ontwerp",
		"huisstijl",
		"social media",
		"seo",
		"sea",
		"adwords",
		"content",
		"fotograf",
		"video",
		"logo",
	],
	financien: [
		"boekhouding",
		"administratie",
		"accountant",
		"fiscaal",
		"belasting",
		"financieel",
		"financier",
		"verzekering",
		"bank",
		"btw",
		"salarisadministratie",
	],
	juridisch: ["juridisch", "advocaat", "notaris", "recht", "jurist", "mediation", "contract"],
	vastgoed: [
		"vastgoed",
		"makelaar",
		"bedrijfsruimte",
		"kantoor",
		"huur",
		"bouw",
		"architect",
		"interieur",
		"inrichting",
		"verbouw",
	],
	team: [
		"personeel",
		"hr",
		"uitzend",
		"werving",
		"coaching",
		"training",
		"opleiding",
		"recruitment",
		"arbo",
		"salarisadministratie",
	],
	subsidies: ["subsidie", "financiering", "krediet", "investering", "fonds", "financieel advies"],
	starten: [
		"advies",
		"coaching",
		"boekhouding",
		"notaris",
		"marketing",
		"website",
		"consultancy",
		"startersbegeleiding",
	],
	ondernemen: ["advies", "coaching", "consultancy", "netwerk", "strategie", "ondernemer"],
	regio: [],
};

export interface MatchedBusiness {
	id: number;
	name: string;
	slug: string;
	city: string | null;
	logoUrl: string | null;
	shortDescription: string | null;
	longDescription: string | null;
	categories: string[];
	isVerified: boolean;
}

export interface MatchResult {
	verified: MatchedBusiness[];
	unverified: MatchedBusiness[];
}

// Backward compatibility
export type VerifiedBusiness = MatchedBusiness;

/** Minimum composite score for a business to qualify as "relevant". */
const MIN_SCORE = 3;
/** Hide the whole section if fewer than this many verified matches qualify. */
const MIN_VERIFIED_TO_SHOW = 2;

const STOP_WORDS = new Set([
	"de",
	"het",
	"een",
	"en",
	"van",
	"voor",
	"in",
	"op",
	"is",
	"je",
	"jouw",
	"je",
	"wat",
	"hoe",
	"zo",
	"met",
	"tot",
	"bij",
	"als",
	"naar",
	"die",
	"dat",
	"aan",
	"over",
	"door",
	"om",
	"nog",
	"wel",
	"niet",
	"ook",
	"maar",
	"dan",
	"moet",
	"laten",
	"maken",
	"worden",
	"stap",
	"complete",
	"gids",
	"tips",
	"alles",
	"praktisch",
	"haalbaar",
	"welke",
	"welk",
	"kan",
	"kun",
	"heb",
	"ben",
	"zijn",
	"hun",
	"deze",
	"dit",
	"veel",
	"meer",
	"goed",
	"beter",
	"echt",
	"vaak",
	"keer",
	"eens",
	"mkb",
	"ondernemer",
	"ondernemers",
	"bedrijf",
	"bedrijven",
	"kempen",
]);

function shuffleArray<T>(arr: T[]): T[] {
	const out = [...arr];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

function extractKeywords(...sources: (string | null | undefined)[]): string[] {
	const joined = sources.filter(Boolean).join(" ").toLowerCase();
	const words = joined
		.replace(/[^a-zA-Zéèëïöüàáâ0-9\s-]/g, " ")
		.split(/\s+/)
		.filter((w) => w.length >= 5 && !STOP_WORDS.has(w));
	return [...new Set(words)];
}

function escapeLike(s: string): string {
	return s.replace(/'/g, "''");
}

interface ScoredRow {
	id: number;
	name: string;
	slug: string;
	city: string | null;
	logoUrl: string | null;
	shortDescription: string | null;
	longDescription: string | null;
	claimedBy: number | null;
	score: number;
}

/**
 * Single SQL pass: filter candidates by category-patterns, then score by
 * keyword hits in tags (×3), name (×2), and short_description (×1),
 * plus a small bonus per distinct category-pattern hit (×1).
 */
function fetchScoredCandidates(
	patterns: string[],
	keywords: string[],
	excludeBusinessId?: number,
): ScoredRow[] {
	if (patterns.length === 0 && keywords.length === 0) return [];

	const patternLikes = patterns.map((p) => `'%${escapeLike(p.toLowerCase())}%'`);
	const kwLikes = keywords.map((k) => `'%${escapeLike(k)}%'`);

	// Candidate pool: at least one category-pattern hit in tags or short_description.
	// If patterns is empty (e.g. 'regio'), fall back to all active businesses.
	const candidateClause =
		patterns.length > 0
			? `AND (
				EXISTS (
					SELECT 1 FROM business_tags bt
					JOIN tags t ON bt.tag_id = t.id
					WHERE bt.business_id = b.id
					AND (${patternLikes.map((l) => `LOWER(t.name) LIKE ${l}`).join(" OR ")})
				)
				OR ${patternLikes.map((l) => `LOWER(COALESCE(b.short_description, '')) LIKE ${l}`).join(" OR ")}
			)`
			: "";

	// Tag score: count distinct tag hits for this business against keywords.
	const tagScoreExpr =
		kwLikes.length > 0
			? `(SELECT COUNT(DISTINCT t.id) FROM business_tags bt
					JOIN tags t ON bt.tag_id = t.id
					WHERE bt.business_id = b.id
					AND (${kwLikes.map((l) => `LOWER(t.name) LIKE ${l}`).join(" OR ")})
				) * 3`
			: "0";

	const nameScoreExpr =
		kwLikes.length > 0
			? `(${kwLikes.map((l) => `CASE WHEN LOWER(b.name) LIKE ${l} THEN 1 ELSE 0 END`).join(" + ")}) * 2`
			: "0";

	const descScoreExpr =
		kwLikes.length > 0
			? `(${kwLikes.map((l) => `CASE WHEN LOWER(COALESCE(b.short_description, '')) LIKE ${l} THEN 1 ELSE 0 END`).join(" + ")})`
			: "0";

	const patternBonusExpr =
		patterns.length > 0
			? `(${patternLikes
					.map(
						(l) =>
							`CASE WHEN EXISTS (
					SELECT 1 FROM business_tags bt2
					JOIN tags t2 ON bt2.tag_id = t2.id
					WHERE bt2.business_id = b.id AND LOWER(t2.name) LIKE ${l}
				) OR LOWER(COALESCE(b.short_description, '')) LIKE ${l} THEN 1 ELSE 0 END`,
					)
					.join(" + ")})`
			: "0";

	const excludeClause = excludeBusinessId ? `AND b.id != ${excludeBusinessId}` : "";

	const query = `
		SELECT * FROM (
			SELECT
				b.id, b.name, b.slug, b.city, b.logo_url AS logoUrl,
				b.short_description AS shortDescription, b.long_description AS longDescription,
				b.claimed_by AS claimedBy,
				(${tagScoreExpr}) + (${nameScoreExpr}) + (${descScoreExpr}) + (${patternBonusExpr}) AS score
			FROM businesses b
			WHERE b.status = 'active' ${excludeClause} ${candidateClause}
		)
		WHERE score > 0
		ORDER BY score DESC, claimedBy IS NULL, RANDOM()
		LIMIT 100
	`;

	return sqlite.prepare(query).all() as ScoredRow[];
}

function attachCategories(rows: ScoredRow[]): Map<number, string[]> {
	if (rows.length === 0) return new Map();
	const ids = rows.map((r) => r.id);
	const catRows = db
		.select({
			businessId: businessCategories.businessId,
			categoryName: categories.name,
		})
		.from(businessCategories)
		.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
		.where(inArray(businessCategories.businessId, ids))
		.all();

	const byBiz = new Map<number, string[]>();
	for (const row of catRows) {
		const existing = byBiz.get(row.businessId) ?? [];
		existing.push(row.categoryName);
		byBiz.set(row.businessId, existing);
	}
	return byBiz;
}

function toMatched(row: ScoredRow, catsByBiz: Map<number, string[]>): MatchedBusiness {
	return {
		id: row.id,
		name: row.name,
		slug: row.slug,
		city: row.city,
		logoUrl: row.logoUrl,
		shortDescription: row.shortDescription,
		longDescription: row.longDescription,
		categories: catsByBiz.get(row.id) ?? [],
		isVerified: row.claimedBy != null && row.logoUrl != null,
	};
}

/**
 * Article-based matching. Pool is filtered by category-patterns, ranked by
 * keyword hits from title + excerpt + metaDescription. Returns up to 6
 * verified (shuffled within top 10) + 3 unverified (top-scored).
 * Returns empty MatchResult if fewer than MIN_VERIFIED_TO_SHOW verified
 * businesses meet the threshold — the section should then be hidden.
 */
export function getBusinessesForArticle(params: {
	articleCategory: string;
	articleTitle?: string;
	articleExcerpt?: string | null;
	articleMetaDescription?: string | null;
	excludeBusinessId?: number;
}): MatchResult {
	const {
		articleCategory,
		articleTitle,
		articleExcerpt,
		articleMetaDescription,
		excludeBusinessId,
	} = params;

	const patterns = CATEGORY_BUSINESS_PATTERNS[articleCategory] ?? [];
	const keywords = extractKeywords(articleTitle, articleExcerpt, articleMetaDescription);

	const scored = fetchScoredCandidates(patterns, keywords, excludeBusinessId);
	if (scored.length === 0) return { verified: [], unverified: [] };

	const verifiedScored = scored.filter(
		(r) => r.claimedBy != null && r.logoUrl != null && r.score >= MIN_SCORE,
	);

	if (verifiedScored.length < MIN_VERIFIED_TO_SHOW) {
		return { verified: [], unverified: [] };
	}

	// Shuffle top 10 verified for variety, take 6
	const verifiedTop = verifiedScored.slice(0, 10);
	const verifiedSelected = shuffleArray(verifiedTop).slice(0, 6);

	// Unverified: top-scored, threshold 2 (slightly looser, since they're supplementary)
	const unverifiedScored = scored.filter(
		(r) => (r.claimedBy == null || r.logoUrl == null) && r.score >= 2,
	);
	const unverifiedTop = unverifiedScored.slice(0, 12);
	const unverifiedSelected = shuffleArray(unverifiedTop).slice(0, 3);

	const allRows = [...verifiedSelected, ...unverifiedSelected];
	const catsByBiz = attachCategories(allRows);

	return {
		verified: verifiedSelected.map((r) => toMatched(r, catsByBiz)),
		unverified: unverifiedSelected.map((r) => toMatched(r, catsByBiz)),
	};
}

/**
 * News-entity matching. Same threshold logic: pool businesses sharing
 * categories with the entity, rank by shared-category count, return up to
 * 6 verified + 3 unverified. Returns empty if <2 verified matches.
 */
export function getBusinessesForEntity(entityType: string, entityId: number): MatchResult {
	if (entityType !== "business") {
		return { verified: [], unverified: [] };
	}

	const bizCatIds = db
		.select({ categoryId: businessCategories.categoryId })
		.from(businessCategories)
		.where(eq(businessCategories.businessId, entityId))
		.all()
		.map((r) => r.categoryId);

	if (bizCatIds.length === 0) return { verified: [], unverified: [] };

	const candidateIdRows = db
		.select({ businessId: businessCategories.businessId })
		.from(businessCategories)
		.where(inArray(businessCategories.categoryId, bizCatIds))
		.all();

	const sharedCount = new Map<number, number>();
	for (const row of candidateIdRows) {
		if (row.businessId === entityId) continue;
		sharedCount.set(row.businessId, (sharedCount.get(row.businessId) ?? 0) + 1);
	}

	const bizIds = [...sharedCount.keys()];
	if (bizIds.length === 0) return { verified: [], unverified: [] };

	const rows = db
		.select({
			id: businesses.id,
			name: businesses.name,
			slug: businesses.slug,
			city: businesses.city,
			logoUrl: businesses.logoUrl,
			shortDescription: businesses.shortDescription,
			longDescription: businesses.longDescription,
			claimedBy: businesses.claimedBy,
		})
		.from(businesses)
		.where(and(eq(businesses.status, "active"), inArray(businesses.id, bizIds)))
		.all()
		.map<ScoredRow>((r) => ({ ...r, score: sharedCount.get(r.id) ?? 0 }))
		.sort((a, b) => b.score - a.score);

	const verifiedRows = rows.filter((r) => r.claimedBy != null && r.logoUrl != null);
	if (verifiedRows.length < MIN_VERIFIED_TO_SHOW) {
		return { verified: [], unverified: [] };
	}

	const verifiedSelected = shuffleArray(verifiedRows.slice(0, 10)).slice(0, 6);
	const unverifiedSelected = shuffleArray(
		rows.filter((r) => r.claimedBy == null || r.logoUrl == null).slice(0, 12),
	).slice(0, 3);

	const allRows = [...verifiedSelected, ...unverifiedSelected];
	const catsByBiz = attachCategories(allRows);

	return {
		verified: verifiedSelected.map((r) => toMatched(r, catsByBiz)),
		unverified: unverifiedSelected.map((r) => toMatched(r, catsByBiz)),
	};
}

// ---- Backward-compatible wrappers (used by existing callers) ----

export function getVerifiedBusinessesForCategory(
	articleCategory: string,
	excludeBusinessId?: number,
	articleTitle?: string,
	articleExcerpt?: string | null,
	articleMetaDescription?: string | null,
): MatchResult {
	return getBusinessesForArticle({
		articleCategory,
		articleTitle,
		articleExcerpt,
		articleMetaDescription,
		excludeBusinessId,
	});
}

export function getVerifiedBusinessesForEntity(entityType: string, entityId: number): MatchResult {
	return getBusinessesForEntity(entityType, entityId);
}
