/**
 * Shared types for the roadmap + survey + character system.
 *
 * The UI agent owns these. The API agent (parallel track) is expected to
 * return payloads matching the shapes below. If the API delivers a different
 * shape, adjust the mapping layer in `fetchRoadmap()` / survey fetchers —
 * NOT these types (they are the contract).
 */

// ----- Pillars -------------------------------------------------------------

/**
 * The eight product pillars. Used as filter tabs on /roadmap and as a
 * `pillar` column on the database-side roadmap_items table.
 */
export const PILLARS = [
	"profielen",
	"leden",
	"community",
	"content",
	"zoeken",
	"communicatie",
	"data",
	"platform",
] as const;

export type Pillar = (typeof PILLARS)[number];

export const PILLAR_LABELS: Record<Pillar, string> = {
	profielen: "Profielen",
	leden: "Leden",
	community: "Community",
	content: "Content",
	zoeken: "Zoeken",
	communicatie: "Communicatie",
	data: "Data",
	platform: "Platform",
};

// ----- Status --------------------------------------------------------------

export const ROADMAP_STATUSES = ["idea", "planned", "in_progress", "live"] as const;
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];

export const STATUS_LABELS: Record<RoadmapStatus, string> = {
	idea: "Idee",
	planned: "Gepland",
	in_progress: "In ontwikkeling",
	live: "Live",
};

/**
 * Tailwind class-fragments per status. Gedempt, niet schreeuwerig — volgens
 * design-eisen. Gebaseerd op bestaande tag-styling van /ontwikkeling.
 */
export const STATUS_STYLES: Record<RoadmapStatus, string> = {
	idea: "bg-gray-100 text-gray-700 border-gray-200",
	planned: "bg-[#0C7ABF]/10 text-[#0C7ABF] border-[#0C7ABF]/20",
	in_progress: "bg-amber-50 text-amber-800 border-amber-200",
	live: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

// ----- Complexity ----------------------------------------------------------

export const COMPLEXITIES = ["S", "M", "L", "XL"] as const;
export type Complexity = (typeof COMPLEXITIES)[number];

export const COMPLEXITY_LABELS: Record<Complexity, string> = {
	S: "Klein",
	M: "Middel",
	L: "Groot",
	XL: "Zeer groot",
};

export const COMPLEXITY_STYLES: Record<Complexity, string> = {
	S: "bg-emerald-50 text-emerald-800 border-emerald-200",
	M: "bg-[#0C7ABF]/10 text-[#0C7ABF] border-[#0C7ABF]/20",
	L: "bg-amber-50 text-amber-800 border-amber-200",
	XL: "bg-violet-50 text-violet-800 border-violet-200",
};

// ----- Roadmap items -------------------------------------------------------

export interface RoadmapItem {
	id: number;
	slug: string;
	title: string;
	description: string;
	pillar: Pillar;
	status: RoadmapStatus;
	complexity: Complexity;
	voteCount: number;
	/** ISO date (YYYY-MM-DD). Present when status=live and it shipped. */
	shippedAt?: string | null;
	/** Free-text release tag, e.g. "v1.16.0". Optional. */
	releaseVersion?: string | null;
}

// ----- Roadmap API shapes --------------------------------------------------

/** GET /api/roadmap response. */
export interface RoadmapListResponse {
	items: RoadmapItem[];
	totalVotes: number;
}

/** POST /api/roadmap/vote body. */
export interface RoadmapVoteRequest {
	itemId: number;
}

/** POST /api/roadmap/vote response. */
export interface RoadmapVoteResponse {
	ok: true;
	itemId: number;
	voteCount: number;
	/** Did this request register a new vote (false if already voted). */
	counted: boolean;
}

// ----- Sorting -------------------------------------------------------------

/**
 * Sort roadmap items by vote count descending, but always push `live` items
 * to the bottom. Used both in the list and as a stable default ordering.
 */
export function sortRoadmapItems(items: RoadmapItem[]): RoadmapItem[] {
	return [...items].sort((a, b) => {
		const aLive = a.status === "live" ? 1 : 0;
		const bLive = b.status === "live" ? 1 : 0;
		if (aLive !== bLive) return aLive - bLive;
		if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
		return a.title.localeCompare(b.title, "nl");
	});
}

/**
 * Filter roadmap items by an optional pillar and a set of selected statuses.
 * Empty `pillar` means "all". Empty `statuses` set means "all".
 */
export function filterRoadmapItems(
	items: RoadmapItem[],
	pillar: Pillar | "",
	statuses: Set<RoadmapStatus>,
): RoadmapItem[] {
	return items.filter((item) => {
		if (pillar && item.pillar !== pillar) return false;
		if (statuses.size > 0 && !statuses.has(item.status)) return false;
		return true;
	});
}
