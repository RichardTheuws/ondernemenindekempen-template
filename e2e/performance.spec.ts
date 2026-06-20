import { expect, test } from "@playwright/test";

test.describe("Performance", () => {
	const pagesToCheck = [
		"/",
		"/bedrijvengids",
		"/nieuws",
		"/evenementen",
		"/kennisbank",
		"/over-ons",
		"/contact",
		"/aanmelden",
		"/ondernemersverenigingen",
	];

	for (const path of pagesToCheck) {
		test(`${path} laadt binnen 5 seconden`, async ({ page }) => {
			const start = Date.now();
			await page.goto(path, { waitUntil: "domcontentloaded" });
			const loadTime = Date.now() - start;
			expect(loadTime, `${path} laadde in ${loadTime}ms`).toBeLessThan(5000);
		});
	}

	test("geen console errors op bedrijvengids", async ({ page }) => {
		const errors: string[] = [];
		page.on("console", (msg) => {
			if (msg.type() === "error") errors.push(msg.text());
		});
		await page.goto("/bedrijvengids");
		await page.waitForTimeout(2000);
		const realErrors = errors.filter(
			(e) =>
				!e.includes("favicon") &&
				!e.includes("Failed to load resource") &&
				!e.includes("Third-party") &&
				!e.includes("Content Security Policy") &&
				!e.includes("cloudflare"),
		);
		expect(realErrors).toHaveLength(0);
	});

	test("geen console errors op nieuws pagina", async ({ page }) => {
		const errors: string[] = [];
		page.on("console", (msg) => {
			if (msg.type() === "error") errors.push(msg.text());
		});
		await page.goto("/nieuws");
		await page.waitForTimeout(2000);
		const realErrors = errors.filter(
			(e) =>
				!e.includes("favicon") &&
				!e.includes("Failed to load resource") &&
				!e.includes("Third-party") &&
				!e.includes("Content Security Policy") &&
				!e.includes("cloudflare"),
		);
		expect(realErrors).toHaveLength(0);
	});

	test("geen console errors op evenementen pagina", async ({ page }) => {
		const errors: string[] = [];
		page.on("console", (msg) => {
			if (msg.type() === "error") errors.push(msg.text());
		});
		await page.goto("/evenementen");
		await page.waitForTimeout(2000);
		const realErrors = errors.filter(
			(e) =>
				!e.includes("favicon") &&
				!e.includes("Failed to load resource") &&
				!e.includes("Third-party") &&
				!e.includes("Content Security Policy") &&
				!e.includes("cloudflare"),
		);
		expect(realErrors).toHaveLength(0);
	});
});

test.describe("API response tijden", () => {
	test("bedrijvengids API reageert binnen 3 seconden", async ({ request }) => {
		const start = Date.now();
		const response = await request.get("/api/bedrijvengids?pagina=1");
		const duration = Date.now() - start;
		expect(response.status()).toBe(200);
		expect(duration, `API reageerde in ${duration}ms`).toBeLessThan(3000);
	});

	test("nieuws API reageert binnen 3 seconden", async ({ request }) => {
		const start = Date.now();
		const response = await request.get("/api/nieuws?pagina=1");
		const duration = Date.now() - start;
		expect(response.status()).toBe(200);
		expect(duration, `API reageerde in ${duration}ms`).toBeLessThan(3000);
	});

	test("evenementen API reageert binnen 3 seconden", async ({ request }) => {
		const start = Date.now();
		const response = await request.get("/api/evenementen?pagina=1");
		const duration = Date.now() - start;
		expect(response.status()).toBe(200);
		expect(duration, `API reageerde in ${duration}ms`).toBeLessThan(3000);
	});
});
