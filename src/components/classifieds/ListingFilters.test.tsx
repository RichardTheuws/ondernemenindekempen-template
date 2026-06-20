// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ListingFilters from "./ListingFilters";

// next/navigation is a module-scope dependency — we need a mock that can track
// router.push calls.
const pushSpy = vi.fn();
const searchParamsGet = vi.fn((key: string) => {
	const mock: Record<string, string | null> = { type: null };
	return mock[key] ?? null;
});

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push: pushSpy, replace: pushSpy, back: () => {}, prefetch: () => {} }),
	useSearchParams: () => ({
		get: searchParamsGet,
	}),
}));

afterEach(() => {
	cleanup();
	pushSpy.mockClear();
	searchParamsGet.mockClear();
});

beforeEach(() => {
	pushSpy.mockClear();
});

describe("ListingFilters", () => {
	it("renders all 5 type checkboxes", () => {
		render(<ListingFilters gemeenten={[]} />);
		const labels = ["Aanbod", "Vraag", "Samenwerking", "Overstock", "Overflow-werk"];
		for (const l of labels) {
			expect(screen.getByText(l)).toBeTruthy();
		}
	});

	it("pushes URL with ?type=aanbod when checkbox clicked", () => {
		render(<ListingFilters gemeenten={[]} />);
		const aanbodLabel = screen.getByText("Aanbod");
		fireEvent.click(aanbodLabel.closest("label") as HTMLLabelElement);
		expect(pushSpy).toHaveBeenCalledWith(expect.stringContaining("type=aanbod"));
	});

	it("pushes URL when sort dropdown changes", () => {
		render(<ListingFilters gemeenten={[]} />);
		// Sorteer-select heeft sr-only label "Sorteer" + visuele "Sorteren: …" in options.
		const sortSelect = screen.getByLabelText(/Sorteer/) as HTMLSelectElement;
		fireEvent.change(sortSelect, { target: { value: "price_asc" } });
		expect(pushSpy).toHaveBeenCalledWith(expect.stringContaining("sort=price_asc"));
	});

	it("shows 'Wis filters' link when any filter is active, and clears on click", async () => {
		render(<ListingFilters gemeenten={[]} />);
		// activate one filter first
		fireEvent.click(screen.getByText("Aanbod").closest("label") as HTMLLabelElement);
		const wipeBtn = await screen.findByRole("button", { name: /Wis filters/i });
		fireEvent.click(wipeBtn);
		// After wipe, router should be pushed to bare /vraag-en-aanbod
		expect(pushSpy).toHaveBeenLastCalledWith("/vraag-en-aanbod");
	});

	// --- v1.25 herontwerp-tests ---

	it("renders country-toggle with 3 options (Beide/Nederland/België) instead of select", () => {
		render(<ListingFilters gemeenten={[]} />);
		// We zoeken de segmented-control-groep en verifiëren dat er 3 buttons zijn
		// met de juiste textContent. Accessible-name is complexer door ingesloten
		// CountryFlag (aria-label="Nederland") — daarom via role=group.
		const group = screen.getByRole("group", { name: /^Land$/ });
		const buttons = group.querySelectorAll("button");
		expect(buttons.length).toBe(3);
		const texts = Array.from(buttons).map((b) => b.textContent?.trim() ?? "");
		expect(texts).toEqual(expect.arrayContaining(["Beide", "Nederland", "België"]));
	});

	it("toggles country when Nederland-button clicked", () => {
		render(<ListingFilters gemeenten={[]} />);
		const group = screen.getByRole("group", { name: /^Land$/ });
		const buttons = Array.from(group.querySelectorAll("button"));
		const nlBtn = buttons.find((b) => b.textContent?.trim() === "Nederland");
		expect(nlBtn).toBeTruthy();
		fireEvent.click(nlBtn as HTMLButtonElement);
		expect(pushSpy).toHaveBeenCalledWith(expect.stringContaining("country=nl"));
	});

	it("sets aria-pressed on active country toggle", () => {
		render(<ListingFilters gemeenten={[]} />);
		const group = screen.getByRole("group", { name: /^Land$/ });
		const buttons = Array.from(group.querySelectorAll("button"));
		const beBtn = buttons.find((b) => b.textContent?.trim() === "België") as HTMLButtonElement;
		expect(beBtn).toBeTruthy();
		// Initially not pressed.
		expect(beBtn.getAttribute("aria-pressed")).toBe("false");
		fireEvent.click(beBtn);
		expect(beBtn.getAttribute("aria-pressed")).toBe("true");
	});

	it("renders prijsrange labels 'Vanaf' en 'Tot'", () => {
		render(<ListingFilters gemeenten={[]} />);
		expect(screen.getByLabelText(/Prijs vanaf/)).toBeTruthy();
		expect(screen.getByLabelText(/Prijs tot/)).toBeTruthy();
		// 'tot'-scheidingslabel visueel tussen de twee inputs
		expect(screen.getByText("tot")).toBeTruthy();
	});

	it("uses warm cream container background", () => {
		const { container } = render(<ListingFilters gemeenten={[]} />);
		const form = container.querySelector("form");
		expect(form?.className).toContain("bg-[#FDF8F3]");
	});
});
