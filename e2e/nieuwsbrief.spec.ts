import { expect, test } from "@playwright/test";

test.describe("Nieuwsbrief", () => {
	test("nieuwsbrief pagina laadt met aanmeldformulier", async ({ page }) => {
		await page.goto("/nieuwsbrief");
		await expect(page.locator("h1")).toBeVisible();
	});

	test("afmelden pagina zonder token toont ongeldige link melding", async ({ page }) => {
		await page.goto("/nieuwsbrief/afmelden");
		await expect(page.locator("text=Ongeldige link")).toBeVisible();
		await expect(page.locator("text=Gebruik de afmeldlink")).toBeVisible();
	});

	test("afmelden pagina met ongeldig token toont foutmelding", async ({ page }) => {
		await page.goto("/nieuwsbrief/afmelden?token=invalid-token-xyz");
		// Should show error after API call fails
		await page.waitForTimeout(3000);
		const errorVisible = await page.locator("text=Er ging iets mis").isVisible();
		const missingVisible = await page.locator("text=Ongeldige link").isVisible();
		// Either the API returns error or the token is treated as missing
		expect(errorVisible || missingVisible).toBeTruthy();
	});

	test("afmelden pagina heeft link naar homepage of contact", async ({ page }) => {
		await page.goto("/nieuwsbrief/afmelden");
		const homeLink = page.locator('a[href="/"]');
		const contactLink = page.locator('a[href="/contact"]');
		const hasLink =
			(await homeLink.isVisible().catch(() => false)) ||
			(await contactLink.isVisible().catch(() => false));
		expect(hasLink).toBeTruthy();
	});
});
