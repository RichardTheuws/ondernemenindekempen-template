import { expect, test } from "@playwright/test";

test.describe("Homepage", () => {
	test("laadt correct met titel en zoekbalk", async ({ page }) => {
		await page.goto("/");
		await expect(page).toHaveTitle(/Ondernemen in de Kempen/);
		await expect(page.locator("header")).toBeVisible();
		await expect(page.locator("footer")).toBeVisible();
		await expect(page.getByPlaceholder(/zoek bedrijven|zoek op naam/i)).toBeVisible();
	});

	test("zoekbalk navigeert naar bedrijvengids", async ({ page }) => {
		await page.goto("/");
		const searchInput = page.getByPlaceholder(/zoek bedrijven|zoek op naam/i);
		await searchInput.fill("loodgieter");
		await searchInput.press("Enter");
		await expect(page).toHaveURL(/bedrijvengids.*zoek=loodgieter/);
	});

	test("categorieën zijn zichtbaar en klikbaar", async ({ page }) => {
		await page.goto("/");
		const categoryLink = page.locator('a[href*="/categorie/"]').first();
		await expect(categoryLink).toBeVisible();
	});

	test("statistieken zijn zichtbaar", async ({ page }) => {
		await page.goto("/");
		await expect(page.locator("text=Bedrijven").first()).toBeVisible();
		await expect(page.locator("text=Gemeenten").first()).toBeVisible();
	});
});

test.describe("Statische pagina's", () => {
	const pages = [
		{ path: "/over-ons", title: /Over/i },
		{ path: "/contact", title: /Contact/i },
		{ path: "/privacy", title: /Privacy/i },
		{ path: "/voor-ondernemers", title: /ondernemer/i },
		{ path: "/aanmelden", title: /aanmelden/i },
		{ path: "/nieuwsbrief", title: /nieuwsbrief/i },
		{ path: "/de-kempen", title: /Kempen/i },
		{ path: "/ondernemersverenigingen", title: /vereniging/i },
	];

	for (const { path, title } of pages) {
		test(`${path} laadt correct`, async ({ page }) => {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
			await expect(page).toHaveTitle(title);
			await expect(page.locator("header")).toBeVisible();
			await expect(page.locator("footer")).toBeVisible();
		});
	}

	test("/contact toont contactinformatie", async ({ page }) => {
		await page.goto("/contact");
		await expect(page.locator("h1")).toContainText(/Contact/i);
		await expect(page.locator("text=E-mail").first()).toBeVisible();
	});
});

test.describe("Regio pagina's", () => {
	test("/regio toont gemeenten", async ({ page }) => {
		const response = await page.goto("/regio");
		expect(response?.status()).toBe(200);
		await expect(page.locator('a[href*="/regio/"]').first()).toBeVisible();
	});

	test("/regio/eersel laadt gemeente pagina", async ({ page }) => {
		const response = await page.goto("/regio/eersel");
		expect(response?.status()).toBe(200);
		await expect(page.locator("h1")).toContainText(/Eersel/i);
	});

	test("/de-kempen/nederlandse-kempen laadt", async ({ page }) => {
		const response = await page.goto("/de-kempen/nederlandse-kempen");
		expect(response?.status()).toBe(200);
	});

	test("/de-kempen/belgische-kempen laadt", async ({ page }) => {
		const response = await page.goto("/de-kempen/belgische-kempen");
		expect(response?.status()).toBe(200);
	});
});
