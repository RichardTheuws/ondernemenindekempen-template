import { expect, test } from "@playwright/test";

test.describe("Header navigatie", () => {
	test("desktop navigatie bevat alle hoofdlinks", async ({ page }) => {
		await page.goto("/");
		const nav = page.locator("header nav").first();
		await expect(nav.locator('a[href="/bedrijvengids"]')).toBeVisible();
		await expect(nav.locator('a[href="/de-kempen"]')).toBeVisible();
		await expect(nav.locator('a[href="/kennisbank"]')).toBeVisible();
		await expect(nav.locator('a[href="/nieuws"]')).toBeVisible();
		await expect(nav.locator('a[href="/evenementen"]')).toBeVisible();
		await expect(nav.locator('a[href="/ondernemersverenigingen"]')).toBeVisible();
		await expect(nav.locator('a[href="/over-ons"]')).toBeVisible();
	});

	test("aanmelden knop in header is zichtbaar", async ({ page }) => {
		await page.goto("/");
		const headerAanmelden = page.locator('header a[href="/aanmelden"]').first();
		await expect(headerAanmelden).toBeVisible();
	});

	test("logo linkt naar homepage", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const logoLink = page.locator('header a[href="/"]');
		await expect(logoLink).toBeVisible();
		await logoLink.click();
		await expect(page).toHaveURL("/");
	});

	test("actieve pagina heeft aria-current=page", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const activeLink = page.locator('header a[aria-current="page"]').first();
		await expect(activeLink).toHaveAttribute("href", "/bedrijvengids");
	});
});

test.describe("Footer", () => {
	test("footer bevat bedrijvengids links", async ({ page }) => {
		await page.goto("/");
		const footer = page.locator("footer");
		await expect(footer.locator('a[href="/bedrijvengids"]')).toBeVisible();
		await expect(footer.locator('a[href="/aanmelden"]')).toBeVisible();
	});

	test("footer bevat informatie links", async ({ page }) => {
		await page.goto("/");
		const footer = page.locator("footer");
		await expect(footer.locator('a[href="/kennisbank"]')).toBeVisible();
		await expect(footer.locator('a[href="/nieuws"]')).toBeVisible();
		await expect(footer.locator('a[href="/evenementen"]')).toBeVisible();
		await expect(footer.locator('a[href="/contact"]')).toBeVisible();
		await expect(footer.locator('a[href="/privacy"]')).toBeVisible();
	});

	test("footer bevat nieuwsbrief aanmelding", async ({ page }) => {
		await page.goto("/");
		const footer = page.locator("footer");
		await expect(footer.locator("text=Nieuwsbrief").first()).toBeVisible();
	});

	test("footer toont copyright tekst", async ({ page }) => {
		await page.goto("/");
		const footer = page.locator("footer");
		await expect(footer.locator("text=Ondernemen in de Kempen").first()).toBeVisible();
		await expect(footer.locator("text=rechten voorbehouden")).toBeVisible();
	});

	test("footer bevat Facebook link", async ({ page }) => {
		await page.goto("/");
		const fbLink = page.locator('footer a[href*="facebook.com/ondernemenindekempen"]');
		await expect(fbLink).toBeVisible();
		await expect(fbLink).toHaveAttribute("target", "_blank");
	});
});
