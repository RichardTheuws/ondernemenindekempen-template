import { expect, test } from "@playwright/test";

test.describe("SEO & Meta tags", () => {
	test("homepage heeft Open Graph tags", async ({ page }) => {
		await page.goto("/");
		const ogTitle = await page.locator('meta[property="og:title"]').getAttribute("content");
		expect(ogTitle).toBeTruthy();
		const ogDescription = await page
			.locator('meta[property="og:description"]')
			.getAttribute("content");
		expect(ogDescription).toBeTruthy();
	});

	test("bedrijfsprofiel heeft structured data", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const firstLink = page.locator('a[href*="/bedrijvengids/"]').first();
		const href = await firstLink.getAttribute("href");
		if (!href) return;
		await page.goto(href);

		const ldJsonScripts = page.locator('script[type="application/ld+json"]');
		const count = await ldJsonScripts.count();
		if (count > 0) {
			const ldJson = await ldJsonScripts.first().textContent();
			expect(ldJson).toBeTruthy();
			if (!ldJson) return;
			const parsed = JSON.parse(ldJson);
			expect(parsed["@type"] || parsed["@graph"]).toBeTruthy();
		}
	});

	test("sitemap index is bereikbaar", async ({ request }) => {
		const response = await request.get("/sitemap-index.xml");
		expect(response.status()).toBe(200);
		const content = await response.text();
		expect(content).toContain("sitemapindex");
	});

	test("robots.txt is bereikbaar", async ({ page }) => {
		const response = await page.goto("/robots.txt");
		expect(response?.status()).toBe(200);
	});

	test("geen dubbele title tags", async ({ page }) => {
		const pagesToCheck = ["/", "/bedrijvengids", "/kennisbank", "/contact", "/evenementen"];
		for (const path of pagesToCheck) {
			await page.goto(path);
			const titles = await page.locator("title").count();
			expect(titles, `${path} heeft ${titles} title tags`).toBeLessThanOrEqual(1);
		}
	});
});

test.describe("Performance basics", () => {
	test("homepage laadt binnen 5 seconden", async ({ page }) => {
		const start = Date.now();
		await page.goto("/", { waitUntil: "domcontentloaded" });
		const loadTime = Date.now() - start;
		expect(loadTime).toBeLessThan(5000);
	});

	test("bedrijvengids laadt binnen 5 seconden", async ({ page }) => {
		const start = Date.now();
		await page.goto("/bedrijvengids", { waitUntil: "domcontentloaded" });
		const loadTime = Date.now() - start;
		expect(loadTime).toBeLessThan(5000);
	});

	test("geen console errors op homepage", async ({ page }) => {
		const errors: string[] = [];
		page.on("console", (msg) => {
			if (msg.type() === "error") errors.push(msg.text());
		});
		await page.goto("/");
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

test.describe("Security basics", () => {
	test("admin routes zijn beschermd", async ({ page }) => {
		const adminRoutes = ["/admin", "/admin/bedrijven", "/admin/claims", "/admin/statistieken"];
		for (const route of adminRoutes) {
			await page.goto(route);
			await expect(page, `${route} moet redirecten naar login`).toHaveURL(/admin\/login/);
		}
	});

	test("profiel routes zijn beschermd", async ({ page }) => {
		const profielRoutes = [
			"/profiel/bewerken",
			"/profiel/nieuws/nieuw",
			"/profiel/evenementen/nieuw",
			"/profiel/instellingen",
		];
		for (const route of profielRoutes) {
			await page.goto(route);
			await expect(page, `${route} moet redirecten naar login`).toHaveURL(/profiel\/login/);
		}
	});

	test("API endpoints weigeren ongeautoriseerde requests", async ({ request }) => {
		const response = await request.post("/api/feeds/fetch");
		expect(response.status()).toBeGreaterThanOrEqual(400);
	});

	test("publieke API routes retourneren valide JSON", async ({ request }) => {
		for (const endpoint of ["/api/bedrijvengids", "/api/nieuws", "/api/evenementen"]) {
			const response = await request.get(endpoint);
			expect(response.status(), `${endpoint} moet 200 retourneren`).toBe(200);
			const data = await response.json();
			expect(data.items).toBeDefined();
			expect(data.totalCount).toBeGreaterThanOrEqual(0);
		}
	});
});
