import { expect, test } from "@playwright/test";

test.describe("SEO meta tags per pagina", () => {
	const pagesToCheck = [
		{ path: "/bedrijvengids", expectedTitle: /bedrijvengids/i },
		{ path: "/nieuws", expectedTitle: /nieuws/i },
		{ path: "/evenementen", expectedTitle: /evenementen/i },
		{ path: "/kennisbank", expectedTitle: /kennisbank/i },
		{ path: "/ondernemersverenigingen", expectedTitle: /vereniging/i },
		{ path: "/over-ons", expectedTitle: /over/i },
		{ path: "/contact", expectedTitle: /contact/i },
		{ path: "/privacy", expectedTitle: /privacy/i },
		{ path: "/aanmelden", expectedTitle: /aanmelden/i },
	];

	for (const { path, expectedTitle } of pagesToCheck) {
		test(`${path} heeft correcte title`, async ({ page }) => {
			await page.goto(path, { timeout: 60000 });
			await expect(page).toHaveTitle(expectedTitle);
		});
	}

	test("meta description is aanwezig op belangrijke pagina's", async ({ page }) => {
		const paths = ["/", "/bedrijvengids", "/nieuws", "/evenementen", "/kennisbank"];
		for (const path of paths) {
			await page.goto(path);
			const desc = await page.locator('meta[name="description"]').getAttribute("content");
			expect(desc, `${path} mist meta description`).toBeTruthy();
			expect(desc?.length, `${path} meta description is te kort`).toBeGreaterThan(30);
		}
	});

	test("canonical URL is aanwezig op belangrijke pagina's", async ({ page }) => {
		const paths = ["/", "/bedrijvengids", "/nieuws", "/evenementen"];
		for (const path of paths) {
			await page.goto(path);
			const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
			expect(canonical, `${path} mist canonical URL`).toBeTruthy();
		}
	});
});

test.describe("Structured data (JSON-LD)", () => {
	test("homepage heeft WebSite en Organization schema", async ({ page }) => {
		await page.goto("/");
		const ldJsonScripts = page.locator('script[type="application/ld+json"]');
		const count = await ldJsonScripts.count();
		expect(count).toBeGreaterThan(0);

		const ldJson = await ldJsonScripts.first().textContent();
		expect(ldJson).toBeTruthy();
		const parsed = JSON.parse(ldJson as string);
		// Should have @graph with WebSite and Organization
		if (parsed["@graph"]) {
			const types = parsed["@graph"].map((item: { "@type": string }) => item["@type"]);
			expect(types).toContain("WebSite");
			expect(types).toContain("Organization");
		}
	});

	test("evenementen pagina heeft ItemList schema als er events zijn", async ({ page }) => {
		await page.goto("/evenementen");
		const ldJsonScripts = page.locator('script[type="application/ld+json"]');
		const count = await ldJsonScripts.count();
		if (count > 0) {
			const ldJson = await ldJsonScripts.first().textContent();
			expect(ldJson).toBeTruthy();
			const parsed = JSON.parse(ldJson as string);
			expect(parsed["@type"]).toBe("ItemList");
		}
	});
});

test.describe("Sitemap inhoud", () => {
	test("sitemap index verwijst naar sub-sitemaps", async ({ request }) => {
		const response = await request.get("/sitemap-index.xml");
		expect(response.status()).toBe(200);
		const content = await response.text();
		expect(content).toContain("sitemapindex");
		expect(content).toContain("/sitemap/0.xml");
	});

	test("robots.txt blokkeert profiel routes", async ({ request }) => {
		const response = await request.get("/robots.txt");
		const content = await response.text();
		expect(content).toContain("Disallow");
		expect(content).toContain("/profiel");
	});
});

test.describe("OG tags per pagina", () => {
	test("publieke pagina's hebben og:title", async ({ page }) => {
		const paths = ["/", "/bedrijvengids", "/kennisbank", "/nieuws", "/evenementen"];
		for (const path of paths) {
			await page.goto(path);
			const ogTitle = await page.locator('meta[property="og:title"]').getAttribute("content");
			expect(ogTitle, `${path} mist og:title`).toBeTruthy();
		}
	});

	test("OG locale is nl_NL", async ({ page }) => {
		await page.goto("/");
		const ogLocale = await page.locator('meta[property="og:locale"]').getAttribute("content");
		expect(ogLocale).toBe("nl_NL");
	});
});
