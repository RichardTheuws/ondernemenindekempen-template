import { describe, expect, it } from "vitest";
import {
	type RoadmapItem,
	type RoadmapStatus,
	filterRoadmapItems,
	sortRoadmapItems,
} from "./types";

function item(partial: Partial<RoadmapItem> & { id: number; title: string }): RoadmapItem {
	return {
		slug: `slug-${partial.id}`,
		description: "desc",
		pillar: "platform",
		status: "idea",
		complexity: "M",
		voteCount: 0,
		...partial,
	} as RoadmapItem;
}

describe("sortRoadmapItems", () => {
	it("orders by vote count descending", () => {
		const sorted = sortRoadmapItems([
			item({ id: 1, title: "Low", voteCount: 1 }),
			item({ id: 2, title: "High", voteCount: 10 }),
			item({ id: 3, title: "Mid", voteCount: 5 }),
		]);
		expect(sorted.map((i) => i.id)).toEqual([2, 3, 1]);
	});

	it("pushes live items to the bottom even if they have many votes", () => {
		const sorted = sortRoadmapItems([
			item({ id: 1, title: "Live big", voteCount: 100, status: "live" }),
			item({ id: 2, title: "Idea small", voteCount: 5, status: "idea" }),
		]);
		expect(sorted.map((i) => i.id)).toEqual([2, 1]);
	});

	it("breaks ties by Dutch title collation", () => {
		const sorted = sortRoadmapItems([
			item({ id: 1, title: "Zebra", voteCount: 5 }),
			item({ id: 2, title: "Appel", voteCount: 5 }),
		]);
		expect(sorted.map((i) => i.id)).toEqual([2, 1]);
	});
});

describe("filterRoadmapItems", () => {
	const base: RoadmapItem[] = [
		item({ id: 1, title: "A", pillar: "profielen", status: "idea" }),
		item({ id: 2, title: "B", pillar: "leden", status: "in_progress" }),
		item({ id: 3, title: "C", pillar: "profielen", status: "live" }),
	];

	it("returns everything when pillar is empty and statuses set is empty", () => {
		const out = filterRoadmapItems(base, "", new Set());
		expect(out).toHaveLength(3);
	});

	it("filters by pillar", () => {
		const out = filterRoadmapItems(base, "profielen", new Set());
		expect(out.map((i) => i.id)).toEqual([1, 3]);
	});

	it("filters by status set", () => {
		const statuses = new Set<RoadmapStatus>(["idea", "in_progress"]);
		const out = filterRoadmapItems(base, "", statuses);
		expect(out.map((i) => i.id)).toEqual([1, 2]);
	});

	it("combines pillar and status", () => {
		const out = filterRoadmapItems(base, "profielen", new Set<RoadmapStatus>(["idea"]));
		expect(out.map((i) => i.id)).toEqual([1]);
	});
});
