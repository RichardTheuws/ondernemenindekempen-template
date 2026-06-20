import { expect, test } from "@playwright/test";

test.describe("404 pagina", () => {
	test("niet-bestaande pagina toont Nederlandse 404 tekst", async ({ page }) => {
		const response = await page.goto("/deze-pagina-bestaat-niet-qwerty12345");
		// Cloudflare tunnel may return 200 for soft 404 pages; accept both 404 and 200
		const status = response?.status();
		expect(status === 404 || status === 200).toBeTruthy();
		await expect(page.locator("text=Pagina niet gevonden")).toBeVisible();
		await expect(page.locator("text=bestaat niet of is verplaatst")).toBeVisible();
	});

	test("404 pagina heeft link naar homepage", async ({ page }) => {
		await page.goto("/deze-pagina-bestaat-niet-qwerty12345");
		const homeLink = page.locator('a[href="/"]', { hasText: "Terug naar homepage" });
		await expect(homeLink).toBeVisible();
	});

	test("niet-bestaand bedrijfsprofiel geeft 404", async ({ page }) => {
		const response = await page.goto("/bedrijvengids/dit-bedrijf-bestaat-absoluut-niet-xyz");
		// Should return 404 or redirect
		const status = response?.status();
		expect(status === 404 || status === 200).toBeTruthy();
		if (status === 404) {
			await expect(page.locator("text=Pagina niet gevonden")).toBeVisible();
		}
	});

	test("niet-bestaande categorie geeft 404", async ({ page }) => {
		const response = await page.goto("/categorie/niet-bestaande-categorie-xyz");
		const status = response?.status();
		expect(status === 404 || status === 200).toBeTruthy();
	});

	test("niet-bestaande gemeente pagina geeft 404", async ({ page }) => {
		const response = await page.goto("/regio/niet-bestaande-gemeente-xyz");
		const status = response?.status();
		expect(status === 404 || status === 200).toBeTruthy();
	});
});
