// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import NewListingForm from "./new-listing-form";

afterEach(() => {
	cleanup();
	try {
		localStorage.clear();
	} catch {
		/* noop */
	}
});

beforeEach(() => {
	try {
		localStorage.clear();
	} catch {
		/* noop */
	}
});

describe("NewListingForm progressive disclosure", () => {
	it("renders only step 1 by default (type picker)", () => {
		render(<NewListingForm categories={[]} gemeenten={[]} />);
		expect(screen.getByText(/Stap 1/)).toBeTruthy();
		// Step 2 is not visible — "Omschrijving" legend only appears after type-keuze.
		expect(screen.queryByText(/Stap 2/)).toBeNull();
	});

	it("reveals step 2 + step 3 after selecting a type", () => {
		render(<NewListingForm categories={[]} gemeenten={[]} />);
		const aanbodRadio = screen.getByDisplayValue("aanbod") as HTMLInputElement;
		fireEvent.click(aanbodRadio);
		expect(screen.getByText(/Stap 2/)).toBeTruthy();
		expect(screen.getByText(/Stap 3/)).toBeTruthy();
	});

	it("shows prijs-veld for aanbod", () => {
		render(<NewListingForm categories={[]} gemeenten={[]} />);
		fireEvent.click(screen.getByDisplayValue("aanbod"));
		expect(screen.getByText(/Prijs op aanvraag/)).toBeTruthy();
	});

	it("hides prijs-veld for samenwerking", () => {
		render(<NewListingForm categories={[]} gemeenten={[]} />);
		fireEvent.click(screen.getByDisplayValue("samenwerking"));
		expect(screen.queryByText(/Prijs op aanvraag/)).toBeNull();
	});

	it("disables submit while type is null", () => {
		render(<NewListingForm categories={[]} gemeenten={[]} />);
		const submit = screen.getByRole("button", { name: /^Plaats$/ });
		expect((submit as HTMLButtonElement).disabled).toBe(true);
	});
});
