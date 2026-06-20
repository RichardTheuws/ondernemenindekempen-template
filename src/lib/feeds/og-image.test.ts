import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetOgImageCacheForTests, fetchOgImage } from "./og-image";

const realFetch = globalThis.fetch;

function mockFetch(impl: (url: string, init?: RequestInit) => Promise<Response> | Response) {
	globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === "string" ? input : input.toString();
		return impl(url, init);
	}) as unknown as typeof fetch;
}

function htmlResponse(body: string, init?: ResponseInit): Response {
	return new Response(body, {
		status: 200,
		headers: { "content-type": "text/html; charset=utf-8" },
		...init,
	});
}

describe("fetchOgImage", () => {
	beforeEach(() => {
		__resetOgImageCacheForTests();
	});
	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("extracts og:image meta tag from HTML", async () => {
		const html = `<!doctype html><html><head>
			<title>News</title>
			<meta property="og:image" content="https://example.com/cover.jpg" />
		</head><body>...</body></html>`;
		mockFetch(async () => htmlResponse(html));

		const result = await fetchOgImage("https://example.com/article");
		expect(result).toBe("https://example.com/cover.jpg");
	});

	it("returns null when HTML has no og:image or twitter:image", async () => {
		const html =
			"<!doctype html><html><head><title>News</title></head><body>just text</body></html>";
		mockFetch(async () => htmlResponse(html));

		const result = await fetchOgImage("https://example.com/article");
		expect(result).toBeNull();
	});

	it("resolves a relative og:image path against the article URL", async () => {
		const html = `<!doctype html><html><head>
			<meta property="og:image" content="/uploads/cover.png" />
		</head></html>`;
		mockFetch(async () => htmlResponse(html));

		const result = await fetchOgImage("https://news.example.com/section/article-123");
		expect(result).toBe("https://news.example.com/uploads/cover.png");
	});

	it("falls back to twitter:image when og:image is absent", async () => {
		const html = `<!doctype html><html><head>
			<meta name="twitter:image" content="https://cdn.example.com/twit.jpg" />
		</head></html>`;
		mockFetch(async () => htmlResponse(html));

		const result = await fetchOgImage("https://example.com/article");
		expect(result).toBe("https://cdn.example.com/twit.jpg");
	});

	it("returns null when fetch times out / aborts", async () => {
		mockFetch(async (_url, init) => {
			// Simulate abort: wait until the signal fires, then throw an AbortError.
			const signal = init?.signal as AbortSignal | undefined;
			if (signal) {
				await new Promise<void>((resolve) => {
					if (signal.aborted) return resolve();
					signal.addEventListener("abort", () => resolve(), { once: true });
				});
			}
			const err = new Error("aborted");
			err.name = "AbortError";
			throw err;
		});

		const result = await fetchOgImage("https://slow.example.com/article");
		expect(result).toBeNull();
	}, 15_000);

	it("caches results so a second call does not refetch", async () => {
		const html = `<!doctype html><html><head>
			<meta property="og:image" content="https://example.com/cover.jpg" />
		</head></html>`;
		const fetchSpy = vi.fn(async () => htmlResponse(html));
		globalThis.fetch = fetchSpy as unknown as typeof fetch;

		const a = await fetchOgImage("https://example.com/cached");
		const b = await fetchOgImage("https://example.com/cached");
		expect(a).toBe("https://example.com/cover.jpg");
		expect(b).toBe("https://example.com/cover.jpg");
		// First call: HEAD + GET (2). Second call should be 0.
		// We don't assert exact count (HEAD may be skipped on tolerant servers),
		// only that the second call did not increase it.
		const callsAfterFirst = fetchSpy.mock.calls.length;
		await fetchOgImage("https://example.com/cached");
		expect(fetchSpy.mock.calls.length).toBe(callsAfterFirst);
	});
});
