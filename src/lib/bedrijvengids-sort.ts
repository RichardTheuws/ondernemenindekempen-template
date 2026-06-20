import { businesses } from "@/lib/db/schema";
import { asc, sql } from "drizzle-orm";

/**
 * Richness score for browse ordering: surfaces complete/claimed profiles first.
 * Claimed (4) + long description (3) + logo (2) + website/email/phone (1 each).
 *
 * Claimed businesses score ≥4, so this also achieves the "verified first" goal
 * without a separate clause.
 */
export const richnessScore = sql`(CASE WHEN ${businesses.claimedBy} IS NOT NULL THEN 4 ELSE 0 END) + (CASE WHEN ${businesses.longDescription} IS NOT NULL AND ${businesses.longDescription} != '' THEN 3 ELSE 0 END) + (CASE WHEN ${businesses.logoUrl} IS NOT NULL AND ${businesses.logoUrl} != '' THEN 2 ELSE 0 END) + (CASE WHEN ${businesses.website} IS NOT NULL AND ${businesses.website} != '' THEN 1 ELSE 0 END) + (CASE WHEN ${businesses.email} IS NOT NULL AND ${businesses.email} != '' THEN 1 ELSE 0 END) + (CASE WHEN ${businesses.phone} IS NOT NULL AND ${businesses.phone} != '' THEN 1 ELSE 0 END)`;

/**
 * Shared browse-order clauses used by BOTH the server-rendered bedrijvengids page
 * (crawlable HTML pagination) AND the infinite-scroll API. Because both endpoints
 * order identically, loading the next page continues exactly where the previous one
 * ended — no duplicates, no skips across the page boundary.
 *
 * Fully deterministic total order: richness DESC, then name ASC, then id ASC as a
 * final tiebreaker (so two equally-rich businesses with the same name never swap).
 */
export const browseOrderClauses = [
	sql`${richnessScore} DESC`,
	asc(businesses.name),
	asc(businesses.id),
];
