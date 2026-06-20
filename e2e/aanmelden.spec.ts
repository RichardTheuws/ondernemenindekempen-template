import { expect, test } from "@playwright/test";

test.describe("Aanmelden formulier", () => {
	test("aanmelden pagina toont alle formuliervelden", async ({ page }) => {
		await page.goto("/aanmelden");
		await expect(page.locator("h1")).toBeVisible();

		// Bedrijfsgegevens fieldset
		await expect(page.locator("legend", { hasText: "Bedrijfsgegevens" })).toBeVisible();
		await expect(page.locator("#name")).toBeVisible();
		await expect(page.locator("#kvk")).toBeVisible();
		await expect(page.locator("#btw")).toBeVisible();

		// Contactgegevens fieldset
		await expect(page.locator("legend", { hasText: "Contactgegevens" })).toBeVisible();
		await expect(page.locator("#contactPerson")).toBeVisible();
		await expect(page.locator("#email")).toBeVisible();
		await expect(page.locator("#phone")).toBeVisible();
		await expect(page.locator("#website")).toBeVisible();

		// Adres fieldset
		await expect(page.locator("legend", { hasText: "Vestigingsadres" })).toBeVisible();
		await expect(page.locator("#street")).toBeVisible();
		await expect(page.locator("#postalCode")).toBeVisible();
		await expect(page.locator("#city")).toBeVisible();

		// Beschrijving fieldset
		await expect(page.locator("legend", { hasText: "Bedrijfsbeschrijving" })).toBeVisible();
		await expect(page.locator("#shortDescription")).toBeVisible();
		await expect(page.locator("#longDescription")).toBeVisible();
	});

	test("submit knop is aanwezig", async ({ page }) => {
		await page.goto("/aanmelden");
		const submitBtn = page.getByRole("button", { name: /bedrijf aanmelden/i });
		await expect(submitBtn).toBeVisible();
	});

	test("verplichte velden zijn gemarkeerd met asterisk", async ({ page }) => {
		await page.goto("/aanmelden");
		// Required fields should have * indicator
		const requiredLabels = page.locator("label:has(span.text-red-500)");
		const count = await requiredLabels.count();
		// At least: name, kvk, contactPerson, email, phone, street, postalCode, city, shortDescription, longDescription
		expect(count).toBeGreaterThanOrEqual(8);
	});

	test("client-side validatie toont foutmeldingen bij leeg formulier", async ({ page }) => {
		await page.goto("/aanmelden");
		// Click submit without filling anything
		const submitBtn = page.getByRole("button", { name: /bedrijf aanmelden/i });
		await submitBtn.click();

		// Should show validation errors (browser native or client-side)
		await page.waitForTimeout(500);
		// Since HTML5 required prevents submission, check that we stay on the page
		await expect(page).toHaveURL(/aanmelden/);
	});

	test("honeypot veld is verborgen", async ({ page }) => {
		await page.goto("/aanmelden");
		// The honeypot field (website_url) should be hidden
		const honeypot = page.locator('input[name="website_url"]');
		await expect(honeypot).toBeHidden();
	});

	test("korte beschrijving heeft maxlength van 140", async ({ page }) => {
		await page.goto("/aanmelden");
		const shortDesc = page.locator("#shortDescription");
		const maxLength = await shortDesc.getAttribute("maxlength");
		expect(maxLength).toBe("140");
	});
});
