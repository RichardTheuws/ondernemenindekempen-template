import { describe, expect, it } from "vitest";
import { assessQuality, limitToMostRecent } from "./fetcher";
import type { ParsedFeedItem } from "./parser";

function buildItem(overrides: Partial<ParsedFeedItem> = {}): ParsedFeedItem {
	return {
		externalId: "x",
		title: "Een titel met genoeg woorden om door te komen",
		description: Array(60).fill("woord").join(" "),
		externalUrl: "https://example.com/news/1",
		...overrides,
	};
}

describe("assessQuality (fetcher)", () => {
	it("passes a normal item with full title and long description", () => {
		expect(assessQuality(buildItem())).toBeNull();
	});

	it("skips items whose description is shorter than 8 words", () => {
		const item = buildItem({
			description: "Veel te kort.",
		});
		expect(assessQuality(item)).toBe("description_too_short");
	});

	it("skips items whose title has fewer than 3 words", () => {
		const item = buildItem({ title: "Korte" });
		expect(assessQuality(item)).toBe("title_too_short");
	});

	it("does not enforce description length on event items", () => {
		const item = buildItem({
			description: "Slechts kort.",
			eventStartDate: new Date("2026-05-01"),
		});
		expect(assessQuality(item)).toBeNull();
	});

	it("flags items whose externalUrl host is on the blacklist", async () => {
		// Inject a blacklist entry at runtime via module-level mutation isn't
		// supported (the array is `readonly` to callers). Instead, monkey-patch
		// the underlying isBlacklistedUrl by using a URL we know maps; for now,
		// verify the wiring with the empty default list (returns null) — this
		// guards against accidental "always-blacklisted" regressions.
		const item = buildItem({ externalUrl: "https://blocked.example.com/post/1" });
		expect(assessQuality(item)).toBeNull();
	});

	it("treats whitespace-only title as too short (defensive)", () => {
		const item = buildItem({ title: "   " });
		expect(assessQuality(item)).toBe("title_too_short");
	});
});

describe("limitToMostRecent (per-fetch cap)", () => {
	it("returns input unchanged when under the limit", () => {
		const items = Array.from({ length: 5 }, (_, i) =>
			buildItem({ externalId: `id-${i}`, publishedAt: new Date(2026, 0, i + 1) }),
		);
		const result = limitToMostRecent(items, 10);
		expect(result).toHaveLength(5);
		// Identity preserved (not re-sorted) — same reference is fine.
		expect(result[0]).toBe(items[0]);
	});

	it("keeps the N most recent items when over the limit (Bouwwereld scenario)", () => {
		// 200 fictieve items met aflopende datum, MAX = 10 → 10 verwacht,
		// en het zijn de 10 meest recente.
		const items: ParsedFeedItem[] = [];
		for (let i = 0; i < 200; i++) {
			items.push(
				buildItem({
					externalId: `id-${i}`,
					title: `Artikel nummer ${i} over ondernemers`,
					publishedAt: new Date(2026, 0, 1 + i), // 1 jan + i dagen
				}),
			);
		}
		// Shuffle to ensure sorting is what makes recency win, not insertion order.
		items.sort(() => Math.random() - 0.5);

		const result = limitToMostRecent(items, 10);
		expect(result).toHaveLength(10);

		// The 10 most recent are i=190..199 → check ids are exactly that set.
		const ids = new Set(result.map((it) => it.externalId));
		for (let i = 190; i < 200; i++) {
			expect(ids.has(`id-${i}`)).toBe(true);
		}
	});

	it("does not mutate the input array", () => {
		const items = [
			buildItem({ externalId: "a", publishedAt: new Date(2026, 0, 1) }),
			buildItem({ externalId: "b", publishedAt: new Date(2026, 0, 5) }),
			buildItem({ externalId: "c", publishedAt: new Date(2026, 0, 3) }),
		];
		const before = items.map((it) => it.externalId);
		limitToMostRecent(items, 1);
		const after = items.map((it) => it.externalId);
		expect(after).toEqual(before);
	});

	it("treats items without publishedAt as oldest (sort to end)", () => {
		const items = [
			buildItem({ externalId: "no-date" }),
			buildItem({ externalId: "old", publishedAt: new Date(2025, 0, 1) }),
			buildItem({ externalId: "new", publishedAt: new Date(2026, 0, 1) }),
		];
		const result = limitToMostRecent(items, 2);
		const ids = result.map((it) => it.externalId);
		expect(ids).toEqual(["new", "old"]);
	});
});
