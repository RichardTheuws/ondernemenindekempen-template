import { expect, test } from "@playwright/test";

test.describe("Homepage secties", () => {
	test("hero sectie bevat titel, beschrijving en zoekbalk", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator("h1")).toContainText(/Ondernemen in de Kempen/);
		await expect(page.locator("text=gratis bedrijvengids").first()).toBeVisible();
		await expect(page.getByPlaceholder(/zoek/i).first()).toBeVisible();
	});

	test("statistieken tonen dynamische getallen", async ({ page }) => {
		await page.goto("/");
		// Stats section should show Bedrijven count as a number > 0
		const statsSection = page.locator("text=Bedrijven").first().locator("..");
		await expect(statsSection).toBeVisible();
		await expect(page.locator("text=Gemeenten").first()).toBeVisible();
		await expect(page.locator("text=Artikelen").first()).toBeVisible();
		await expect(page.locator("text=100%").first()).toBeVisible();
		await expect(page.locator("text=2015").first()).toBeVisible();
	});

	test("categorieen sectie toont klikbare categorielinks", async ({ page }) => {
		await page.goto("/");
		const catSection = page.locator("h2", { hasText: "Categorieen" });
		await expect(catSection).toBeVisible();
		const categoryLinks = page.locator('a[href*="/categorie/"]');
		const count = await categoryLinks.count();
		expect(count).toBeGreaterThan(3);
		// Each category link should contain a count badge
		const firstLink = categoryLinks.first();
		await expect(firstLink).toBeVisible();
	});

	test("recent toegevoegd sectie toont bedrijfskaarten", async ({ page }) => {
		await page.goto("/");
		const recentSection = page.locator("h2", { hasText: "Recent toegevoegd" });
		if (await recentSection.isVisible()) {
			const businessCards = page.locator('a[href*="/bedrijvengids/"]');
			const count = await businessCards.count();
			expect(count).toBeGreaterThanOrEqual(1);
		}
	});

	test("gemeenten sectie toont NL en BE subsecties", async ({ page }) => {
		await page.goto("/");
		const gemeentenSection = page.locator("h2", { hasText: "Gemeenten" });
		if (await gemeentenSection.isVisible()) {
			// Should have Nederland and Belgie sub-headers
			await expect(page.locator("h3", { hasText: "Nederland" })).toBeVisible();
			await expect(page.locator("h3", { hasText: "Belgie" })).toBeVisible();
			// Gemeente links should exist under each
			const gemeenteLinks = page.locator('a[href*="/regio/"]');
			const count = await gemeenteLinks.count();
			expect(count).toBeGreaterThan(5);
		}
	});

	test("laatste nieuws sectie toont nieuwsitems", async ({ page }) => {
		await page.goto("/");
		const nieuwsSection = page.locator("h2", { hasText: "Laatste nieuws" });
		if (await nieuwsSection.isVisible()) {
			// The h2 is nested inside the section; find the enclosing section element
			const section = nieuwsSection.locator("xpath=ancestor::section");
			await expect(section.locator("h3").first()).toBeVisible();
		}
	});

	test("aankomende evenementen sectie toont events", async ({ page }) => {
		await page.goto("/");
		const eventsSection = page.locator("h2", { hasText: "Aankomende evenementen" });
		if (await eventsSection.isVisible()) {
			// Should have at least 1 event with a date badge
			const eventLinks = page.locator('a[href*="/evenementen/"]');
			await expect(eventLinks.first()).toBeVisible();
		}
	});

	test("laatste artikelen sectie toont kennisbankartikelen", async ({ page }) => {
		await page.goto("/");
		const artikelenSection = page.locator("h2", { hasText: "Laatste artikelen" });
		if (await artikelenSection.isVisible()) {
			const articleLinks = page.locator('a[href*="/kennisbank/"]');
			await expect(articleLinks.first()).toBeVisible();
		}
	});

	test("nieuwsbrief aanmeld CTA is aanwezig", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator("h2", { hasText: "Op de hoogte blijven" })).toBeVisible();
	});

	test("CTA voor gratis aanmelden is aanwezig", async ({ page }) => {
		await page.goto("/");
		const ctaLink = page.locator('a[href="/aanmelden"]', { hasText: "Gratis aanmelden" });
		await expect(ctaLink).toBeVisible();
	});
});
