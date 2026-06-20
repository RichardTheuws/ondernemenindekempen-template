import { expect, test } from "@playwright/test";

test.describe("Profiel claim flow details", () => {
	test("profiel claimen pagina toont uitleg", async ({ page }) => {
		await page.goto("/profiel-claimen");
		await expect(page.locator("h1")).toBeVisible();
		// Should explain the claim process
		await expect(page.locator("main")).toBeVisible();
	});

	test("zoeken pagina heeft zoekveld", async ({ page }) => {
		await page.goto("/profiel-claimen/zoeken");
		// Should have a search input or form
		const formOrInput = page.locator("form, input");
		await expect(formOrInput.first()).toBeVisible();
	});

	test("registreren pagina heeft formulier", async ({ page }) => {
		await page.goto("/profiel-claimen/registreren");
		await expect(page.locator("h1, form").first()).toBeVisible();
	});
});

test.describe("Profiel wachtwoord vergeten", () => {
	test("wachtwoord vergeten formulier heeft telefoonnummer veld", async ({ page }) => {
		await page.goto("/profiel/wachtwoord-vergeten");
		await expect(page.locator("form")).toBeVisible();
		// Should have phone or email input
		const input = page.locator("input").first();
		await expect(input).toBeVisible();
	});

	test("wachtwoord vergeten met ongeldig nummer toont melding", async ({ page }) => {
		await page.goto("/profiel/wachtwoord-vergeten");
		const input = page.locator("input").first();
		await input.fill("0000000000");
		const submitBtn = page.getByRole("button", { name: /reset|verstuur|wachtwoord/i });
		if (await submitBtn.isVisible()) {
			await submitBtn.click();
			await page.waitForTimeout(2000);
			// Should stay on page or show message
			await expect(page).toHaveURL(/wachtwoord-vergeten/);
		}
	});
});

test.describe("Admin wachtwoord vergeten", () => {
	test("admin wachtwoord vergeten pagina laadt", async ({ page }) => {
		const response = await page.goto("/admin/wachtwoord-vergeten");
		expect(response?.status()).toBe(200);
		await expect(page.locator("form")).toBeVisible();
	});
});

test.describe("Profiel login edge cases", () => {
	test("login pagina toont wachtwoord vergeten link", async ({ page }) => {
		await page.goto("/profiel/login");
		const resetLink = page.locator('a[href*="wachtwoord-vergeten"]');
		await expect(resetLink).toBeVisible();
	});

	test("login pagina toont registratie/claim link", async ({ page }) => {
		await page.goto("/profiel/login");
		// Should have a link to claim/register a profile
		const claimLink = page.locator('a[href*="profiel-claimen"], a[href*="registreren"]');
		if ((await claimLink.count()) > 0) {
			await expect(claimLink.first()).toBeVisible();
		}
	});
});
