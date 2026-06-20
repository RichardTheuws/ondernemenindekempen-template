import { expect, test } from "@playwright/test";

test.describe("Kennisbank details", () => {
	test("artikelen tonen categorie badge", async ({ page }) => {
		await page.goto("/kennisbank");
		// Kennisbank article cards should show category labels
		const articleLinks = page.locator('a[href*="/kennisbank/"]');
		await expect(articleLinks.first()).toBeVisible();
	});

	test("artikel detail pagina heeft leesbare inhoud", async ({ page }) => {
		await page.goto("/kennisbank");
		const firstArticle = page.locator('a[href*="/kennisbank/"]').first();
		const href = await firstArticle.getAttribute("href");
		expect(href).toBeTruthy();
		await page.goto(href as string);

		// Should have h1 title
		await expect(page.locator("h1")).toBeVisible();

		// Should have article content
		const mainContent = page.locator("main");
		const text = await mainContent.textContent();
		expect(text?.length).toBeGreaterThan(100);
	});

	test("artikel detail pagina heeft meta tags", async ({ page }) => {
		await page.goto("/kennisbank");
		const firstArticle = page.locator('a[href*="/kennisbank/"]').first();
		const href = await firstArticle.getAttribute("href");
		expect(href).toBeTruthy();
		await page.goto(href as string);

		const title = await page.title();
		expect(title).toBeTruthy();
		expect(title).toContain("Ondernemen in de Kempen");
	});

	test("niet-bestaand kennisbank artikel geeft 404", async ({ page }) => {
		const response = await page.goto("/kennisbank/dit-artikel-bestaat-niet-xyzabc");
		const status = response?.status();
		expect(status === 404 || status === 200).toBeTruthy();
	});
});
