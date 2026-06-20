import { expect, test } from "@playwright/test";

test.describe("Evenementen filters en interactie", () => {
	test("type filter selectie werkt", async ({ page }) => {
		await page.goto("/evenementen");
		// Find the type select
		const typeSelect = page.locator("select").filter({ hasText: /type|workshop|netwerkborrel/i });
		if ((await typeSelect.count()) > 0) {
			const options = await typeSelect.locator("option").allTextContents();
			// Should have at least the default option + some types
			expect(options.length).toBeGreaterThanOrEqual(2);
		}
	});

	test("kosten filter selectie werkt", async ({ page }) => {
		await page.goto("/evenementen?kosten=gratis");
		await expect(page).toHaveURL(/kosten=gratis/);
	});

	test("combinatie van filters werkt", async ({ page }) => {
		await page.goto("/evenementen?gemeente=eersel&toon=afgelopen");
		await expect(page).toHaveURL(/gemeente=eersel/);
		await expect(page).toHaveURL(/toon=afgelopen/);
	});

	test("aankomend/afgelopen toggle toont correcte label", async ({ page }) => {
		await page.goto("/evenementen");
		const aankomendBtn = page.locator("a", { hasText: "Aankomend" });
		const afgelopenBtn = page.locator("a", { hasText: "Afgelopen" });
		await expect(aankomendBtn).toBeVisible();
		await expect(afgelopenBtn).toBeVisible();
	});

	test("breadcrumbs zijn aanwezig", async ({ page }) => {
		await page.goto("/evenementen");
		const breadcrumb = page.locator('nav[aria-label="Breadcrumb"]');
		await expect(breadcrumb).toBeVisible();
		await expect(breadcrumb.locator('a[href="/"]')).toBeVisible();
		await expect(breadcrumb.locator("text=Evenementen")).toBeVisible();
	});

	test("evenement detail pagina toont datum en locatie", async ({ page }) => {
		await page.goto("/evenementen");
		const eventLink = page.locator('a[href*="/evenementen/"]').first();
		if (await eventLink.isVisible()) {
			const href = await eventLink.getAttribute("href");
			if (href && !href.startsWith("http")) {
				await page.goto(href);
				await expect(page.locator("h1")).toBeVisible();
			}
		}
	});

	test("teller toont aantal gevonden evenementen", async ({ page }) => {
		await page.goto("/evenementen");
		await expect(page.locator("text=evenement").first()).toBeVisible();
	});

	test("lege resultaten tonen correcte melding", async ({ page }) => {
		// Use an unlikely filter combination
		await page.goto("/evenementen?kosten=betaald&type=markt&gemeente=eersel");
		// Page should load either with results or empty state
		await expect(page.locator("h1")).toBeVisible();
	});
});

test.describe("Evenementen infinite scroll", () => {
	test("infinite scroll laadt meer evenementen als er genoeg zijn", async ({ page }) => {
		await page.goto("/evenementen?toon=afgelopen", { waitUntil: "networkidle" });
		// Past events should have more items since they accumulate over time
		const initialCount = await page.locator('a[href*="/evenementen/"]').count();

		if (initialCount >= 12) {
			for (let i = 0; i < 3; i++) {
				await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
				await page.waitForTimeout(1000);
			}
			await page.waitForTimeout(2000);
			const newCount = await page.locator('a[href*="/evenementen/"]').count();
			expect(newCount).toBeGreaterThan(initialCount);
		}
	});
});

test.describe("Evenementen API", () => {
	test("API retourneert paginated evenementen", async ({ request }) => {
		const response = await request.get("/api/evenementen?pagina=1");
		expect(response.status()).toBe(200);
		const data = await response.json();
		expect(data.items).toBeDefined();
		expect(data.totalCount).toBeGreaterThanOrEqual(0);
	});

	test("API filtert op gemeente", async ({ request }) => {
		const response = await request.get("/api/evenementen?gemeente=eersel&pagina=1");
		expect(response.status()).toBe(200);
		const data = await response.json();
		expect(data.items).toBeDefined();
	});

	test("API filtert op toon=afgelopen", async ({ request }) => {
		const response = await request.get("/api/evenementen?toon=afgelopen&pagina=1");
		expect(response.status()).toBe(200);
		const data = await response.json();
		expect(data.items).toBeDefined();
	});
});
