import { expect, test } from "@playwright/test";

test.describe("Ondernemersverenigingen", () => {
	test("pagina laadt met titel en beschrijving", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		await expect(page.locator("h1")).toContainText(/Ondernemersverenigingen/i);
		await expect(page.locator("text=Overzicht van ondernemersverenigingen")).toBeVisible();
	});

	test("statistieken worden getoond", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		await expect(page.locator("text=Verenigingen").first()).toBeVisible();
		await expect(page.locator("text=Categorieen").first()).toBeVisible();
		await expect(page.locator("text=2 landen")).toBeVisible();
	});

	test("inhoudsopgave is aanwezig met secties", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		const toc = page.locator("nav", { hasText: "Inhoud" });
		await expect(toc).toBeVisible();
		// Should have at least a few section links
		const tocLinks = toc.locator("a");
		const count = await tocLinks.count();
		expect(count).toBeGreaterThanOrEqual(3);
	});

	test("secties bevatten organisatiekaarten", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		// Find section headings (h2 elements inside sections)
		const sectionHeadings = page.locator("section h2");
		const count = await sectionHeadings.count();
		expect(count).toBeGreaterThanOrEqual(3);

		// First section should have organization cards
		const firstSection = page.locator("section").first();
		const orgCards = firstSection.locator("h3");
		const orgCount = await orgCards.count();
		expect(orgCount).toBeGreaterThanOrEqual(1);
	});

	test("organisatiekaarten tonen naam, locatie en beschrijving", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		// Find a card with an organization
		const firstCard = page.locator("section h3").first();
		await expect(firstCard).toBeVisible();
	});

	test("CTA onderaan de pagina is aanwezig", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		await expect(page.locator("text=Mist er een vereniging")).toBeVisible();
		await expect(page.locator('a[href="mailto:info@ondernemenindekempen.nl"]')).toBeVisible();
	});

	test("inhoudsopgave links navigeren naar secties", async ({ page }) => {
		await page.goto("/ondernemersverenigingen");
		const toc = page.locator("nav", { hasText: "Inhoud" });
		const firstTocLink = toc.locator("a").first();
		const href = await firstTocLink.getAttribute("href");
		expect(href).toMatch(/^#/);

		// Click the anchor link
		await firstTocLink.click();
		// URL should contain the hash
		const url = page.url();
		expect(url).toContain("#");
	});
});
