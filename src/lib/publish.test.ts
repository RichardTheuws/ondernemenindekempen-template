import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as indexnow from "./indexnow";
import { notifyPublished } from "./publish";

describe("notifyPublished", () => {
	beforeEach(() => {
		vi.spyOn(indexnow, "pingIndexNow").mockResolvedValue({ ok: true, status: 200 });
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("pings IndexNow with absolute /nieuws URL", async () => {
		await notifyPublished({ type: "nieuws", slug: "voorbeeld-bericht" });
		expect(indexnow.pingIndexNow).toHaveBeenCalledWith([
			"https://www.ondernemenindekempen.nl/nieuws/voorbeeld-bericht",
		]);
	});

	it("pings IndexNow with absolute /kennisbank URL", async () => {
		await notifyPublished({ type: "kennisbank", slug: "kor-2026" });
		expect(indexnow.pingIndexNow).toHaveBeenCalledWith([
			"https://www.ondernemenindekempen.nl/kennisbank/kor-2026",
		]);
	});

	it("skips ping when publishedAt is in the future", async () => {
		const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
		await notifyPublished({ type: "nieuws", slug: "scheduled", publishedAt: future });
		expect(indexnow.pingIndexNow).not.toHaveBeenCalled();
	});

	it("pings when publishedAt is in the past", async () => {
		const past = new Date(Date.now() - 1000);
		await notifyPublished({ type: "nieuws", slug: "live-now", publishedAt: past });
		expect(indexnow.pingIndexNow).toHaveBeenCalledOnce();
	});

	it("pings when publishedAt is null (treat as immediate)", async () => {
		await notifyPublished({ type: "nieuws", slug: "no-date", publishedAt: null });
		expect(indexnow.pingIndexNow).toHaveBeenCalledOnce();
	});

	it("does not throw if pingIndexNow rejects", async () => {
		vi.spyOn(indexnow, "pingIndexNow").mockRejectedValueOnce(new Error("network down"));
		await expect(notifyPublished({ type: "nieuws", slug: "boom" })).resolves.toBeUndefined();
	});
});
