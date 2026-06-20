import { describe, expect, it } from "vitest";

describe("vitest smoke", () => {
	it("draait en kan importeren via @-alias", async () => {
		const { generateSlug } = await import("@/lib/text-utils");
		expect(generateSlug("Hallo Wereld")).toBe("hallo-wereld");
	});
});
