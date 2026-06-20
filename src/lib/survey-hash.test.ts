import { describe, expect, it } from "vitest";
import { extractIp, isValidEmail, makeEmailHash, makeVoterHash } from "./survey-hash";

describe("makeVoterHash", () => {
	it("produces a 32-char hex string", () => {
		const hash = makeVoterHash("127.0.0.1", "Mozilla/5.0");
		expect(hash).toMatch(/^[a-f0-9]{32}$/);
	});

	it("is deterministic for the same ip+ua (within same process)", () => {
		const a = makeVoterHash("1.2.3.4", "ua-string");
		const b = makeVoterHash("1.2.3.4", "ua-string");
		expect(a).toBe(b);
	});

	it("differs when ip changes", () => {
		const a = makeVoterHash("1.2.3.4", "same-ua");
		const b = makeVoterHash("5.6.7.8", "same-ua");
		expect(a).not.toBe(b);
	});

	it("differs when ua changes", () => {
		const a = makeVoterHash("1.2.3.4", "ua-a");
		const b = makeVoterHash("1.2.3.4", "ua-b");
		expect(a).not.toBe(b);
	});
});

describe("makeEmailHash", () => {
	it("returns null for empty/invalid input", () => {
		expect(makeEmailHash(null)).toBeNull();
		expect(makeEmailHash("")).toBeNull();
		expect(makeEmailHash("no-at-sign")).toBeNull();
		expect(makeEmailHash(undefined)).toBeNull();
	});

	it("normalises case before hashing", () => {
		const lower = makeEmailHash("foo@bar.nl");
		const upper = makeEmailHash("FOO@BAR.NL");
		expect(lower).toBe(upper);
		expect(lower).toMatch(/^[a-f0-9]{32}$/);
	});

	it("trims whitespace before hashing", () => {
		expect(makeEmailHash("  foo@bar.nl  ")).toBe(makeEmailHash("foo@bar.nl"));
	});
});

describe("extractIp", () => {
	it("uses the first entry of x-forwarded-for", () => {
		const headers = {
			get: (name: string) =>
				name === "x-forwarded-for" ? "203.0.113.1, 10.0.0.1, 172.16.0.1" : null,
		};
		expect(extractIp(headers)).toBe("203.0.113.1");
	});

	it("falls back to 'unknown' when header is missing", () => {
		const headers = { get: () => null };
		expect(extractIp(headers)).toBe("unknown");
	});

	it("trims whitespace", () => {
		const headers = { get: () => "  203.0.113.1  " };
		expect(extractIp(headers)).toBe("203.0.113.1");
	});
});

describe("isValidEmail", () => {
	it("accepts normal addresses", () => {
		expect(isValidEmail("foo@bar.nl")).toBe(true);
		expect(isValidEmail("richard@theuws.com")).toBe(true);
	});

	it("rejects malformed addresses", () => {
		expect(isValidEmail("no-at")).toBe(false);
		expect(isValidEmail("no@tld")).toBe(false);
		expect(isValidEmail("@missing-local.nl")).toBe(false);
	});

	it("rejects addresses over 254 chars", () => {
		const huge = `${"a".repeat(250)}@b.nl`;
		expect(isValidEmail(huge)).toBe(false);
	});
});
