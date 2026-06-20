import { describe, expect, it } from "vitest";
import { buildNieuwsFilterHref } from "./nieuws-filter";

describe("buildNieuwsFilterHref", () => {
	it("returns bare /nieuws when no filters are set", () => {
		expect(buildNieuwsFilterHref("", "")).toBe("/nieuws");
	});

	it("includes only the land param", () => {
		expect(buildNieuwsFilterHref("nl", "")).toBe("/nieuws?land=nl");
		expect(buildNieuwsFilterHref("be", "")).toBe("/nieuws?land=be");
	});

	it("includes only the type param", () => {
		expect(buildNieuwsFilterHref("", "gemeente")).toBe("/nieuws?type=gemeente");
		expect(buildNieuwsFilterHref("", "vereniging")).toBe("/nieuws?type=vereniging");
	});

	it("combines land + type when both are set", () => {
		expect(buildNieuwsFilterHref("nl", "gemeente")).toBe("/nieuws?land=nl&type=gemeente");
		expect(buildNieuwsFilterHref("be", "overheid")).toBe("/nieuws?land=be&type=overheid");
	});
});
