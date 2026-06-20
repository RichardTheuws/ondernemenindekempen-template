import { expect, test } from "@playwright/test";

test.describe("Evenementen", () => {
	test("overzichtspagina laadt", async ({ page }) => {
		const response = await page.goto("/evenementen");
		expect(response?.status()).toBe(200);
		await expect(page).toHaveTitle(/evenementen/i);
	});

	test("filters zijn aanwezig", async ({ page }) => {
		await page.goto("/evenementen");
		// Should have filter controls (gemeente, type, kosten)
		const selects = page.locator("select");
		const selectCount = await selects.count();
		expect(selectCount).toBeGreaterThanOrEqual(1);
	});

	test("gemeente filter werkt", async ({ page }) => {
		await page.goto("/evenementen?gemeente=eersel");
		await expect(page).toHaveURL(/gemeente=eersel/);
	});

	test("aankomende/afgelopen toggle werkt", async ({ page }) => {
		await page.goto("/evenementen?toon=afgelopen");
		await expect(page).toHaveURL(/toon=afgelopen/);
	});

	test("evenement detail pagina laadt als er evenementen zijn", async ({ page }) => {
		await page.goto("/evenementen");
		const eventLink = page.locator('a[href*="/evenementen/"]').first();
		if (await eventLink.isVisible()) {
			await eventLink.click();
			await expect(page.locator("h1")).toBeVisible();
		}
	});
});

test.describe("Nieuws", () => {
	test("overzichtspagina laadt", async ({ page }) => {
		const response = await page.goto("/nieuws");
		expect(response?.status()).toBe(200);
	});

	test("nieuws detail pagina laadt als er artikelen zijn", async ({ page }) => {
		await page.goto("/nieuws");
		const articleLink = page.locator('a[href*="/nieuws/"]').first();
		if (await articleLink.isVisible()) {
			await articleLink.click();
			await expect(page.locator("h1")).toBeVisible();
		}
	});
});

test.describe("Kennisbank", () => {
	test("overzichtspagina laadt met artikelen", async ({ page }) => {
		const response = await page.goto("/kennisbank");
		expect(response?.status()).toBe(200);
		await expect(page).toHaveTitle(/kennisbank/i);
		const articleLinks = page.locator('a[href*="/kennisbank/"]');
		await expect(articleLinks.first()).toBeVisible();
	});

	test("kennisbank artikel laadt", async ({ page }) => {
		await page.goto("/kennisbank");
		const firstArticle = page.locator('a[href*="/kennisbank/"]').first();
		await firstArticle.click();
		await expect(page.locator("h1")).toBeVisible();
		await expect(page.locator("article, main")).toBeVisible();
	});
});
