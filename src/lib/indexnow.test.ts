import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pingIndexNow } from "./indexnow";

const realFetch = globalThis.fetch;

afterEach(() => {
	globalThis.fetch = realFetch;
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
});

describe("pingIndexNow", () => {
	beforeEach(() => {
		vi.stubEnv("INDEXNOW_KEY", "testkey1234567890");
	});

	it("returns ok=false when no urls are passed", async () => {
		const fetchSpy = vi.fn();
		globalThis.fetch = fetchSpy as unknown as typeof fetch;

		const result = await pingIndexNow([]);
		expect(result.ok).toBe(false);
		expect(result.status).toBe(0);
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it("returns ok=false when INDEXNOW_KEY is missing", async () => {
		vi.stubEnv("INDEXNOW_KEY", "");
		const fetchSpy = vi.fn();
		globalThis.fetch = fetchSpy as unknown as typeof fetch;
		// Silence the expected warning to keep test output clean.
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

		const result = await pingIndexNow(["https://www.ondernemenindekempen.nl/x"]);
		expect(result.ok).toBe(false);
		expect(fetchSpy).not.toHaveBeenCalled();
		expect(warnSpy).toHaveBeenCalled();
	});

	it("POSTs the correct payload to api.indexnow.org", async () => {
		const fetchSpy = vi.fn<typeof fetch>(async () => new Response("", { status: 200 }));
		globalThis.fetch = fetchSpy as unknown as typeof fetch;

		const urls = [
			"https://www.ondernemenindekempen.nl/nieuws/foo",
			"https://www.ondernemenindekempen.nl/kennisbank/bar",
		];
		const result = await pingIndexNow(urls);

		expect(result.ok).toBe(true);
		expect(result.status).toBe(200);
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		const call = fetchSpy.mock.calls[0];
		const url = call[0] as string;
		const init = call[1] as RequestInit | undefined;
		expect(url).toBe("https://api.indexnow.org/indexnow");
		expect(init?.method).toBe("POST");
		const headers = (init?.headers ?? {}) as Record<string, string>;
		expect(headers["Content-Type"]).toContain("application/json");
		const body = JSON.parse(init?.body as string);
		expect(body).toEqual({
			host: "www.ondernemenindekempen.nl",
			key: "testkey1234567890",
			keyLocation: "https://www.ondernemenindekempen.nl/testkey1234567890.txt",
			urlList: urls,
		});
	});

	it("returns ok=false on non-2xx response without throwing", async () => {
		globalThis.fetch = (async () => new Response("nope", { status: 422 })) as typeof fetch;
		vi.spyOn(console, "warn").mockImplementation(() => undefined);

		const result = await pingIndexNow(["https://www.ondernemenindekempen.nl/x"]);
		expect(result.ok).toBe(false);
		expect(result.status).toBe(422);
	});

	it("returns ok=false on network error without throwing", async () => {
		globalThis.fetch = (async () => {
			throw new Error("ENETUNREACH");
		}) as typeof fetch;
		vi.spyOn(console, "warn").mockImplementation(() => undefined);

		const result = await pingIndexNow(["https://www.ondernemenindekempen.nl/x"]);
		expect(result.ok).toBe(false);
		expect(result.status).toBe(0);
		expect(result.reason).toContain("ENETUNREACH");
	});
});
