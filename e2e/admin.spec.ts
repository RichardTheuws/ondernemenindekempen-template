import { expect, test } from "@playwright/test";

const ADMIN_USER = process.env.ADMIN_USER ?? "admin@example.com";
const ADMIN_PASS = process.env.ADMIN_PASS ?? "change-me-in-production";

async function adminLogin(page: import("@playwright/test").Page): Promise<boolean> {
	await page.goto("/admin/login");
	await page.getByLabel(/gebruikersnaam/i).fill(ADMIN_USER);
	await page.getByLabel(/wachtwoord/i).fill(ADMIN_PASS);
	await page.getByRole("button", { name: /inloggen/i }).click();
	try {
		await page.waitForURL((url) => !url.pathname.includes("/login"), { timeout: 10000 });
		return true;
	} catch {
		return false;
	}
}

test.describe("Admin login", () => {
	test("login pagina laadt", async ({ page }) => {
		const response = await page.goto("/admin/login");
		expect(response?.status()).toBe(200);
		await expect(page.locator("form")).toBeVisible();
	});

	test("login met ongeldige gegevens toont foutmelding", async ({ page }) => {
		await page.goto("/admin/login");
		await page.getByLabel(/gebruikersnaam/i).fill("nope");
		await page.getByLabel(/wachtwoord/i).fill("nope");
		await page.getByRole("button", { name: /inloggen/i }).click();
		await expect(page.locator("text=Ongeldige")).toBeVisible({ timeout: 5000 });
	});

	test("beschermde admin routes redirecten naar login", async ({ page }) => {
		const adminRoutes = ["/admin", "/admin/bedrijven", "/admin/claims", "/admin/statistieken"];
		for (const route of adminRoutes) {
			await page.goto(route);
			await expect(page, `${route} moet redirecten`).toHaveURL(/admin\/login/);
		}
	});
});

test.describe("Admin dashboard (authenticated)", () => {
	test.beforeEach(async ({ page }) => {
		const loggedIn = await adminLogin(page);
		test.skip(!loggedIn, "Admin login mislukt — controleer ADMIN_USER/ADMIN_PASS env vars");
	});

	test("dashboard laadt met statistieken", async ({ page }) => {
		await expect(page.locator("h1")).toContainText(/Dashboard/i);
	});

	const adminPages = [
		{ path: "/admin/bedrijven", heading: /Bedrijven/i },
		{ path: "/admin/bedrijven/nieuw", heading: /Nieuw bedrijf/i },
		{ path: "/admin/aanmeldingen", heading: /Aanmeldingen/i },
		{ path: "/admin/claims", heading: /Claims/i },
		{ path: "/admin/categorieen", heading: /Categorie/i },
		{ path: "/admin/tags", heading: /Tags/i },
		{ path: "/admin/kennisbank", heading: /Kennisbank/i },
		{ path: "/admin/berichten", heading: /Berichten/i },
		{ path: "/admin/feeds", heading: /Feeds/i },
		{ path: "/admin/feeds/wachtrij", heading: /Wachtrij/i },
		{ path: "/admin/verenigingen", heading: /Verenigingen/i },
		{ path: "/admin/gemeenten-beheer", heading: /Gemeenten/i },
		{ path: "/admin/abonnees", heading: /Abonnees/i },
		{ path: "/admin/nieuwsbrief", heading: /Nieuwsbrief/i },
		{ path: "/admin/statistieken", heading: /Statistieken/i },
		{ path: "/admin/instellingen", heading: /Instellingen/i },
	];

	for (const { path, heading } of adminPages) {
		test(`${path} laadt`, async ({ page }) => {
			await page.goto(path);
			// Should not be redirected to login
			await expect(page).not.toHaveURL(/login/);
			if (heading) {
				await expect(page.locator("h1")).toContainText(heading);
			} else {
				await expect(page.locator("h1, form")).toBeVisible();
			}
		});
	}
});
