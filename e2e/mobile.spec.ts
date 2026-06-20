import { expect, test } from "@playwright/test";

test.describe("Mobile responsive", () => {
	test.use({ viewport: { width: 375, height: 812 } });

	test("hamburger menu is zichtbaar op mobiel", async ({ page }) => {
		await page.goto("/");
		const menuButton = page.getByLabel(/menu/i);
		await expect(menuButton).toBeVisible();
	});

	test("hamburger menu opent en toont navigatielinks", async ({ page }) => {
		await page.goto("/");
		const menuButton = page.getByLabel(/menu openen/i);
		await expect(menuButton).toBeVisible();

		await menuButton.click();
		// After clicking, mobile nav should show links
		const mobileNav = page.locator("header nav").last();
		await expect(mobileNav.locator('a[href="/bedrijvengids"]')).toBeVisible();
		await expect(mobileNav.locator('a[href="/nieuws"]')).toBeVisible();
		await expect(mobileNav.locator('a[href="/evenementen"]')).toBeVisible();
	});

	test("desktop navigatie is verborgen op mobiel", async ({ page }) => {
		await page.goto("/");
		// Desktop nav should have the md:flex hidden pattern
		const desktopNav = page.locator("header nav.hidden");
		await expect(desktopNav).toBeHidden();
	});

	test("homepage is scrollbaar op mobiel", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator("h1")).toBeVisible();
		await expect(page.locator("footer")).toBeVisible();
	});

	test("bedrijvengids werkt op mobiel", async ({ page }) => {
		await page.goto("/bedrijvengids");
		await expect(page.locator("h1")).toBeVisible();
		const cards = page.locator('a[href*="/bedrijvengids/"]');
		await expect(cards.first()).toBeVisible();
	});

	test("evenementen filters zijn bruikbaar op mobiel", async ({ page }) => {
		await page.goto("/evenementen");
		await expect(page.locator("h1")).toBeVisible();
		// Filters should be visible and usable
		const selects = page.locator("select");
		if ((await selects.count()) > 0) {
			await expect(selects.first()).toBeVisible();
		}
	});
});

test.describe("Tablet responsive", () => {
	test.use({ viewport: { width: 768, height: 1024 } });

	test("layout past zich aan op tablet formaat", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator("h1")).toBeVisible();
		await expect(page.locator("header")).toBeVisible();
		await expect(page.locator("footer")).toBeVisible();
	});

	test("bedrijvengids toont grid op tablet", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const cards = page.locator('a[href*="/bedrijvengids/"]');
		await expect(cards.first()).toBeVisible();
		const count = await cards.count();
		expect(count).toBeGreaterThan(3);
	});
});
