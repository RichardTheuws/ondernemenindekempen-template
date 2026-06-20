import { describe, expect, it, vi } from "vitest";
import { formatRelative } from "./PostAuthor";

describe("formatRelative", () => {
	it("returns 'zojuist' for <1 min diff", () => {
		const now = Math.floor(Date.now() / 1000);
		expect(formatRelative(now)).toBe("zojuist");
		expect(formatRelative(now - 30)).toBe("zojuist");
	});

	it("returns minutes when <1 uur", () => {
		const now = Math.floor(Date.now() / 1000);
		expect(formatRelative(now - 60)).toBe("1 min geleden");
		expect(formatRelative(now - 60 * 15)).toBe("15 min geleden");
	});

	it("returns hours when <1 dag", () => {
		const now = Math.floor(Date.now() / 1000);
		expect(formatRelative(now - 60 * 60)).toBe("1 uur geleden");
		expect(formatRelative(now - 60 * 60 * 5)).toBe("5 uur geleden");
	});

	it("returns days when <7 dagen", () => {
		const now = Math.floor(Date.now() / 1000);
		expect(formatRelative(now - 86400)).toBe("1 dag geleden");
		expect(formatRelative(now - 86400 * 3)).toBe("3 dagen geleden");
	});

	it("returns a NL-formatted date when >=7 dagen", () => {
		// Fixed date: 12 May 2026
		const fixed = new Date("2026-05-12T09:00:00Z");
		vi.setSystemTime(new Date("2026-06-01T09:00:00Z"));
		const ts = Math.floor(fixed.getTime() / 1000);
		const result = formatRelative(ts);
		expect(result).toMatch(/mei/);
		expect(result).toMatch(/2026/);
		vi.useRealTimers();
	});
});
