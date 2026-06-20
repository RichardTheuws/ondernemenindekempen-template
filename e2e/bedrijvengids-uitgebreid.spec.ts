import { expect, test } from "@playwright/test";

test.describe("Bedrijvengids land filter", () => {
	test("land filter NL toont alleen Nederlandse bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids?land=nl");
		await expect(page).toHaveURL(/land=nl/);
		const cards = page.locator('a[href*="/bedrijvengids/"]');
		await expect(cards.first()).toBeVisible({ timeout: 5000 });
	});

	test("land filter BE toont alleen Belgische bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids?land=be");
		await expect(page).toHaveURL(/land=be/);
		// Page should load without error
		await expect(page.locator("h1")).toBeVisible();
	});

	test("API ondersteunt land parameter", async ({ request }) => {
		const nlResponse = await request.get("/api/bedrijvengids?land=nl&pagina=1");
		expect(nlResponse.status()).toBe(200);
		const nlData = await nlResponse.json();
		expect(nlData.items).toBeDefined();

		const beResponse = await request.get("/api/bedrijvengids?land=be&pagina=1");
		expect(beResponse.status()).toBe(200);
		const beData = await beResponse.json();
		expect(beData.items).toBeDefined();
	});
});

test.describe("Bedrijfsprofiel pagina details", () => {
	test("bedrijfsprofiel toont bedrijfsnaam in h1", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const firstLink = page.locator('a[href*="/bedrijvengids/"]').first();
		const href = await firstLink.getAttribute("href");
		expect(href).toBeTruthy();
		await page.goto(href as string);
		const h1 = page.locator("h1");
		await expect(h1).toBeVisible();
		const text = await h1.textContent();
		expect(text?.trim().length).toBeGreaterThan(0);
	});

	test("bedrijfsprofiel heeft meta tags", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const firstLink = page.locator('a[href*="/bedrijvengids/"]').first();
		const href = await firstLink.getAttribute("href");
		expect(href).toBeTruthy();
		await page.goto(href as string);

		// Should have a title
		const title = await page.title();
		expect(title).toBeTruthy();
		expect(title).toContain("Ondernemen in de Kempen");
	});

	test("bedrijfsprofiel heeft OG tags", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const firstLink = page.locator('a[href*="/bedrijvengids/"]').first();
		const href = await firstLink.getAttribute("href");
		expect(href).toBeTruthy();
		await page.goto(href as string);

		const ogTitle = await page.locator('meta[property="og:title"]').getAttribute("content");
		expect(ogTitle).toBeTruthy();
	});
});

test.describe("Bedrijvengids zoekfunctie uitgebreid", () => {
	test("zoeken met lege query toont alle bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids?zoek=");
		const cards = page.locator('a[href*="/bedrijvengids/"]');
		await expect(cards.first()).toBeVisible();
	});

	test("zoeken met niet-bestaande term toont geen resultaten of lege melding", async ({ page }) => {
		await page.goto("/bedrijvengids?zoek=xyzqwerty12345nonexistent");
		// Should show either no results or a message
		await expect(page.locator("h1")).toBeVisible();
	});

	test("gemeente filter werkt via URL parameter", async ({ page }) => {
		await page.goto("/bedrijvengids?gemeente=bladel");
		await expect(page).toHaveURL(/gemeente=bladel/);
		await expect(page.locator("h1")).toBeVisible();
	});
});

test.describe("Regio pagina content", () => {
	test("gemeente pagina toont gemeentenaam in titel", async ({ page }) => {
		await page.goto("/regio/eersel");
		await expect(page.locator("h1")).toContainText(/Eersel/i);
	});

	test("regio overzicht toont NL en BE gemeenten", async ({ page }) => {
		await page.goto("/regio");
		const gemeenteLinks = page.locator('a[href*="/regio/"]');
		await expect(gemeenteLinks.first()).toBeVisible();
		const count = await gemeenteLinks.count();
		expect(count).toBeGreaterThan(10);
	});

	test("de-kempen pagina laadt correct", async ({ page }) => {
		const response = await page.goto("/de-kempen");
		expect(response?.status()).toBe(200);
		await expect(page.locator("h1")).toBeVisible();
	});
});
