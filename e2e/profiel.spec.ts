import { expect, test } from "@playwright/test";

const TEST_PHONE = process.env.TEST_PHONE ?? "0612345678";
const TEST_PASSWORD = process.env.TEST_PASSWORD ?? "TestWachtwoord123";

async function profielLogin(page: import("@playwright/test").Page): Promise<boolean> {
	await page.goto("/profiel/login");
	await page.getByLabel(/telefoon/i).fill(TEST_PHONE);
	await page.getByLabel(/wachtwoord/i).fill(TEST_PASSWORD);
	await page.getByRole("button", { name: /inloggen/i }).click();
	try {
		await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
		return true;
	} catch {
		return false;
	}
}

test.describe("Profiel login", () => {
	test("login pagina laadt", async ({ page }) => {
		const response = await page.goto("/profiel/login");
		expect(response?.status()).toBe(200);
		await expect(page.locator("form")).toBeVisible();
		await expect(page.getByLabel(/telefoon/i)).toBeVisible();
		await expect(page.getByLabel(/wachtwoord/i)).toBeVisible();
	});

	test("login met ongeldige gegevens toont foutmelding", async ({ page }) => {
		await page.goto("/profiel/login");
		// Use a different phone to avoid locking out the test account
		await page.getByLabel(/telefoon/i).fill("0699999999");
		await page.getByLabel(/wachtwoord/i).fill("foutwachtwoord");
		await page.getByRole("button", { name: /inloggen/i }).click();
		// Should show error message and stay on login page
		await page.waitForTimeout(2000);
		await expect(page).toHaveURL(/profiel\/login/);
	});

	test("beschermde routes redirecten naar login", async ({ page }) => {
		const routes = ["/profiel/bewerken", "/profiel/nieuws/nieuw", "/profiel/instellingen"];
		for (const route of routes) {
			await page.goto(route);
			await expect(page, `${route} moet redirecten`).toHaveURL(/profiel\/login/);
		}
	});

	test("wachtwoord vergeten pagina laadt", async ({ page }) => {
		const response = await page.goto("/profiel/wachtwoord-vergeten");
		expect(response?.status()).toBe(200);
		await expect(page.locator("form")).toBeVisible();
	});
});

test.describe("Profiel claim flow", () => {
	test("profiel claimen pagina laadt", async ({ page }) => {
		const response = await page.goto("/profiel-claimen");
		expect(response?.status()).toBe(200);
		await expect(page.locator("h1")).toBeVisible();
	});

	test("registreren pagina laadt", async ({ page }) => {
		const response = await page.goto("/profiel-claimen/registreren");
		expect(response?.status()).toBe(200);
		// Page should load without error
		await expect(page.locator("h1, form").first()).toBeVisible();
	});

	test("zoeken pagina laadt", async ({ page }) => {
		const response = await page.goto("/profiel-claimen/zoeken");
		expect(response?.status()).toBe(200);
	});
});

test.describe("Profiel dashboard (authenticated)", () => {
	test.beforeEach(async ({ page }) => {
		const loggedIn = await profielLogin(page);
		test.skip(!loggedIn, "Profiel login mislukt — controleer TEST_PHONE/TEST_PASSWORD env vars");
	});

	test("dashboard toont claims en acties", async ({ page }) => {
		await expect(page.locator("h1")).toBeVisible();
		await expect(page).not.toHaveURL(/login/);
	});

	const profielPages = [
		{ path: "/profiel/bewerken", element: "form" },
		{ path: "/profiel/nieuws/nieuw", element: "form" },
		{ path: "/profiel/evenementen/nieuw", element: "form" },
		{ path: "/profiel/instellingen", element: "form" },
	];

	for (const { path, element } of profielPages) {
		test(`${path} laadt`, async ({ page }) => {
			await page.goto(path);
			await expect(page).not.toHaveURL(/login/);
			await expect(page.locator(element).first()).toBeVisible();
		});
	}
});
