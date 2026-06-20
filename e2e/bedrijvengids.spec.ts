import { expect, test } from "@playwright/test";

test.describe("Bedrijvengids", () => {
	test("overzichtspagina laadt met bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids");
		await expect(page).toHaveTitle(/bedrijvengids/i);
		const businessLinks = page.locator('a[href*="/bedrijvengids/"]');
		await expect(businessLinks.first()).toBeVisible();
		const count = await businessLinks.count();
		expect(count).toBeGreaterThan(5);
	});

	test("zoekfunctie filtert bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const searchInput = page.getByPlaceholder(/zoek/i).first();
		await searchInput.fill("merchandise");
		await searchInput.press("Enter");
		await expect(page).toHaveURL(/zoek=merchandise/);
		await expect(page.locator("main")).toContainText(/Merchandise/i);
	});

	test("categorie filter werkt", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const categorySelect = page.locator("select").first();
		if (await categorySelect.isVisible()) {
			const options = await categorySelect.locator("option").allTextContents();
			expect(options.length).toBeGreaterThan(1);
		}
	});

	test("infinite scroll laadt meer bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids", { waitUntil: "networkidle" });
		const initialCards = page.locator('a[href*="/bedrijvengids/"]');
		const initialCount = await initialCards.count();
		expect(initialCount).toBeLessThanOrEqual(24);

		// Scroll to bottom repeatedly to trigger IntersectionObserver
		for (let i = 0; i < 3; i++) {
			await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
			await page.waitForTimeout(1000);
		}
		// Wait for API response and render
		await page.waitForTimeout(2000);
		const newCount = await page.locator('a[href*="/bedrijvengids/"]').count();
		expect(newCount).toBeGreaterThan(initialCount);
	});

	test("back-to-top button verschijnt na scrollen", async ({ page }) => {
		await page.goto("/bedrijvengids", { waitUntil: "networkidle" });
		const btn = page.getByLabel("Naar boven");
		// Scroll down well past threshold
		for (let i = 0; i < 3; i++) {
			await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
			await page.waitForTimeout(500);
		}
		await expect(btn).toBeVisible({ timeout: 5000 });
	});

	test("bedrijfsprofiel pagina laadt correct", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const firstBusiness = page.locator('a[href*="/bedrijvengids/"]').first();
		const href = await firstBusiness.getAttribute("href");
		expect(href).toBeTruthy();
		if (!href) return;
		await page.goto(href);
		await expect(page.locator("h1")).toBeVisible();
		await expect(page.locator("main")).toBeVisible();
	});
});

test.describe("Categorie pagina's", () => {
	test("/categorie/[slug] laadt bedrijven", async ({ page }) => {
		await page.goto("/bedrijvengids");
		const categoryLink = page.locator('a[href*="/categorie/"]').first();
		if (await categoryLink.isVisible()) {
			const href = await categoryLink.getAttribute("href");
			if (!href) return;
			await page.goto(href);
			await expect(page.locator("h1")).toBeVisible();
		}
	});

	test("categorie pagina gebruikt infinite scroll", async ({ page }) => {
		// Zakelijke dienstverlening has the most businesses
		await page.goto("/categorie/zakelijke-dienstverlening", { waitUntil: "networkidle" });
		const cards = page.locator('a[href*="/bedrijvengids/"]');
		const initialCount = await cards.count();

		if (initialCount >= 24) {
			// Scroll to trigger loading more
			for (let i = 0; i < 3; i++) {
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				await page.waitForTimeout(1000);
			}
			await page.waitForTimeout(2000);
			const newCount = await page.locator('a[href*="/bedrijvengids/"]').count();
			expect(newCount).toBeGreaterThan(initialCount);
		}
	});
});

test.describe("Regio pagina's - infinite scroll", () => {
	test("gemeente pagina gebruikt infinite scroll", async ({ page }) => {
		// Bladel has 80 businesses — guaranteed to have multiple pages
		await page.goto("/regio/bladel", { waitUntil: "networkidle" });
		const cards = page.locator('a[href*="/bedrijvengids/"]');
		const initialCount = await cards.count();
		expect(initialCount).toBeLessThanOrEqual(24);

		// Scroll to trigger loading more
		for (let i = 0; i < 3; i++) {
			await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
			await page.waitForTimeout(1000);
		}
		await page.waitForTimeout(2000);
		const newCount = await page.locator('a[href*="/bedrijvengids/"]').count();
		expect(newCount).toBeGreaterThan(initialCount);
	});

	test("API /api/bedrijvengids?gemeente= retourneert data", async ({ request }) => {
		const response = await request.get("/api/bedrijvengids?gemeente=eersel&pagina=1");
		expect(response.status()).toBe(200);
		const data = await response.json();
		expect(data.items).toBeDefined();
		expect(data.totalCount).toBeGreaterThan(0);
	});

	test("API /api/bedrijvengids?categorie= retourneert data", async ({ request }) => {
		const response = await request.get(
			"/api/bedrijvengids?categorie=zakelijke-dienstverlening&pagina=1",
		);
		expect(response.status()).toBe(200);
		const data = await response.json();
		expect(data.items).toBeDefined();
		expect(data.totalCount).toBeGreaterThan(0);
	});
});
