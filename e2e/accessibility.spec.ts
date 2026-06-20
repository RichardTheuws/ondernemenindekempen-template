import { expect, test } from "@playwright/test";

test.describe("Accessibility", () => {
	test("skip-to-content link is aanwezig en werkt", async ({ page }) => {
		await page.goto("/");
		// Skip link should exist but be visually hidden
		const skipLink = page.locator('a[href="#main-content"]');
		await expect(skipLink).toHaveCount(1);
		await expect(skipLink).toContainText("Ga naar hoofdinhoud");

		// Main content target should exist
		const mainContent = page.locator("#main-content");
		await expect(mainContent).toHaveCount(1);
	});

	test("skip-to-content link wordt zichtbaar bij focus", async ({ page }) => {
		await page.goto("/");
		// Tab to the skip link
		await page.keyboard.press("Tab");
		const skipLink = page.locator('a[href="#main-content"]');
		// After focus the skip link should become visible (not sr-only)
		await expect(skipLink).toBeFocused();
	});

	test("pagina heeft correcte lang attribuut", async ({ page }) => {
		await page.goto("/");
		const htmlLang = await page.locator("html").getAttribute("lang");
		expect(htmlLang).toBe("nl");
	});

	test("afbeeldingen hebben alt attributen", async ({ page }) => {
		await page.goto("/");
		const images = page.locator("img");
		const count = await images.count();
		for (let i = 0; i < Math.min(count, 10); i++) {
			const alt = await images.nth(i).getAttribute("alt");
			// alt attribute should exist (can be empty for decorative images)
			expect(alt, `Image ${i} mist alt attribuut`).not.toBeNull();
		}
	});

	test("formulieren hebben labels", async ({ page }) => {
		await page.goto("/aanmelden");
		// All input fields should have associated labels
		const inputs = page.locator("input:not([type=hidden]):not([type=submit])");
		const count = await inputs.count();
		for (let i = 0; i < count; i++) {
			const input = inputs.nth(i);
			const id = await input.getAttribute("id");
			const ariaLabel = await input.getAttribute("aria-label");
			const ariaHidden = await input.getAttribute("aria-hidden");
			// Skip honeypot and hidden fields
			if (ariaHidden === "true") continue;
			const tabIndex = await input.getAttribute("tabindex");
			if (tabIndex === "-1") continue;

			if (id) {
				const label = page.locator(`label[for="${id}"]`);
				const labelCount = await label.count();
				if (labelCount === 0 && !ariaLabel) {
					// Check if wrapped in a label
					const parentLabel = input.locator("xpath=ancestor::label");
					expect(
						await parentLabel.count(),
						`Input "${id}" mist een label of aria-label`,
					).toBeGreaterThan(0);
				}
			}
		}
	});

	test("hoofdcontent heeft h1 heading op elke pagina", async ({ page }) => {
		const pages = [
			"/bedrijvengids",
			"/nieuws",
			"/evenementen",
			"/kennisbank",
			"/over-ons",
			"/contact",
			"/aanmelden",
		];
		for (const path of pages) {
			await page.goto(path);
			const h1Count = await page.locator("h1").count();
			expect(h1Count, `${path} moet precies 1 h1 hebben`).toBe(1);
		}
	});

	test("breadcrumbs hebben correcte aria-label", async ({ page }) => {
		await page.goto("/nieuws");
		const breadcrumb = page.locator('nav[aria-label="Breadcrumb"]');
		await expect(breadcrumb).toBeVisible();
		await expect(breadcrumb.locator("text=Home")).toBeVisible();
	});

	test("evenementen pagina heeft breadcrumbs", async ({ page }) => {
		await page.goto("/evenementen");
		const breadcrumb = page.locator('nav[aria-label="Breadcrumb"]');
		await expect(breadcrumb).toBeVisible();
		await expect(breadcrumb.locator("text=Evenementen")).toBeVisible();
	});

	test("keyboard navigatie door header links werkt", async ({ page }) => {
		await page.goto("/");
		// Tab through the skip link and then into header
		await page.keyboard.press("Tab"); // Skip link
		await page.keyboard.press("Tab"); // Logo link
		const focused = page.locator(":focus");
		const tagName = await focused.evaluate((el) => el.tagName.toLowerCase());
		expect(tagName).toBe("a");
	});
});
