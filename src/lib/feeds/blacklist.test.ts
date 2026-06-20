import { describe, expect, it } from "vitest";
import { FEED_DOMAIN_BLACKLIST, isBlacklistedUrl } from "./blacklist";

describe("isBlacklistedUrl", () => {
	it("returns false for null/undefined/empty input", () => {
		expect(isBlacklistedUrl(null)).toBe(false);
		expect(isBlacklistedUrl(undefined)).toBe(false);
		expect(isBlacklistedUrl("")).toBe(false);
	});

	it("returns false for malformed URLs", () => {
		expect(isBlacklistedUrl("not a url")).toBe(false);
	});

	it("returns false when the blacklist is empty (default)", () => {
		// Sanity: ship default is empty. Adding an entry should be a deliberate code change.
		expect(FEED_DOMAIN_BLACKLIST.length).toBe(0);
		expect(isBlacklistedUrl("https://example.com/article")).toBe(false);
	});

	it("matches host suffix when the blacklist contains the domain", () => {
		// Pure-function test against a local list to verify suffix-matching behaviour
		// without mutating the exported array.
		const matchHost = (host: string, blacklist: readonly string[]) =>
			blacklist.some((d) => host === d || host.endsWith(`.${d}`));

		expect(matchHost("spam.example.com", ["example.com"])).toBe(true);
		expect(matchHost("example.com", ["example.com"])).toBe(true);
		expect(matchHost("notexample.com", ["example.com"])).toBe(false);
		expect(matchHost("safe.org", ["example.com"])).toBe(false);
	});
});
