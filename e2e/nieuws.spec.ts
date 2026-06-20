import { expect, test } from "@playwright/test";

test.describe("Nieuws pagina", () => {
	test("overzichtspagina toont titel en aantal berichten", async ({ page }) => {
		await page.goto("/nieuws");
		await expect(page.locator("h1")).toContainText("Nieuws");
		// Should show total count in parentheses
		await expect(page.locator("text=berichten").first()).toBeVisible();
	});

	test("breadcrumbs zijn aanwezig", async ({ page }) => {
		await page.goto("/nieuws");
		const breadcrumb = page.locator('nav[aria-label="Breadcrumb"]');
		await expect(breadcrumb).toBeVisible();
		await expect(breadcrumb.locator('a[href="/"]')).toBeVisible();
		await expect(breadcrumb.locator("text=Nieuws")).toBeVisible();
	});

	test("nieuwsitems worden getoond als er nieuws is", async ({ page }) => {
		await page.goto("/nieuws");
		// Should show news items or empty state
		const newsItems = page.locator('a[href*="/nieuws/"]');
		const emptyState = page.locator("text=Geen nieuwsberichten");
		const hasNews = (await newsItems.count()) > 0;
		const hasEmpty = await emptyState.isVisible().catch(() => false);
		expect(hasNews || hasEmpty).toBeTruthy();
	});

	test("infinite scroll laadt meer nieuwsitems", async ({ page }) => {
		await page.goto("/nieuws", { waitUntil: "networkidle" });
		// Count initial items (could be news cards or links)
		const initialCount = await page.locator("article, [class*=grid] > a").count();

		if (initialCount >= 12) {
			// Scroll to trigger loading more
			for (let i = 0; i < 3; i++) {
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				await page.waitForTimeout(1000);
			}
			await page.waitForTimeout(2000);
			const newCount = await page.locator("article, [class*=grid] > a").count();
			expect(newCount).toBeGreaterThan(initialCount);
		}
	});

	test("nieuws detail pagina toont volledige inhoud", async ({ page }) => {
		await page.goto("/nieuws");
		const firstArticle = page.locator('a[href*="/nieuws/"]').first();
		if (await firstArticle.isVisible()) {
			const href = await firstArticle.getAttribute("href");
			// Only test internal articles (not external links)
			if (href && !href.startsWith("http")) {
				await page.goto(href);
				await expect(page.locator("h1")).toBeVisible();
			}
		}
	});

	test("back-to-top knop is aanwezig", async ({ page }) => {
		await page.goto("/nieuws");
		// Back to top should be in the DOM
		const backToTop = page.getByLabel("Naar boven");
		// Initially hidden, scroll down to make it appear
		for (let i = 0; i < 3; i++) {
			await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
			await page.waitForTimeout(500);
		}
		if ((await page.evaluate(() => document.body.scrollHeight)) > 1500) {
			await expect(backToTop).toBeVisible({ timeout: 5000 });
		}
	});
});

test.describe("Nieuws API", () => {
	test("API retourneert paginated nieuws", async ({ request }) => {
		const response = await request.get("/api/nieuws?pagina=1");
		expect(response.status()).toBe(200);
		const data = await response.json();
		expect(data.items).toBeDefined();
		expect(data.totalCount).toBeGreaterThanOrEqual(0);
		expect(Array.isArray(data.items)).toBeTruthy();
	});

	test("API pagina 2 retourneert andere items dan pagina 1", async ({ request }) => {
		const page1 = await request.get("/api/nieuws?pagina=1");
		const data1 = await page1.json();

		if (data1.totalCount > 12) {
			const page2 = await request.get("/api/nieuws?pagina=2");
			const data2 = await page2.json();
			expect(data2.items.length).toBeGreaterThan(0);
			// Items should be different
			if (data1.items.length > 0 && data2.items.length > 0) {
				expect(data1.items[0].id).not.toBe(data2.items[0].id);
			}
		}
	});
});
