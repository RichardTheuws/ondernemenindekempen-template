// @vitest-environment jsdom
import type { ClassifiedsListing } from "@/lib/classifieds/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ListingContactBar from "./ListingContactBar";

afterEach(cleanup);

const baseListing: Pick<
	ClassifiedsListing,
	"id" | "slug" | "title" | "status" | "validUntil" | "contactPreferences" | "authorId"
> = {
	id: 10,
	slug: "test-slug",
	title: "Test listing",
	status: "published",
	validUntil: Math.floor(Date.now() / 1000) + 30 * 86400,
	contactPreferences: { messaging: true, telegram: false, email: false, phone: false },
	authorId: 99,
};

describe("ListingContactBar", () => {
	it("shows login-prompt when viewer is not logged in", () => {
		render(<ListingContactBar listing={baseListing} viewerIsLoggedIn={false} />);
		const loginLink = screen.getByRole("link", { name: /Log in om contact op te nemen/i });
		expect(loginLink).toBeTruthy();
		expect(loginLink.getAttribute("href")).toContain("/profiel/login");
		expect(loginLink.getAttribute("href")).toContain("return=/vraag-en-aanbod/test-slug");
	});

	it("shows 'Neem contact op' when logged in and not author", () => {
		render(<ListingContactBar listing={baseListing} viewerIsLoggedIn={true} viewerId={42} />);
		const btn = screen.getByRole("button", { name: /Neem contact op/ });
		expect(btn).toBeTruthy();
	});

	it("hides contact-button when viewer IS the author", () => {
		render(<ListingContactBar listing={baseListing} viewerIsLoggedIn={true} viewerId={99} />);
		expect(screen.queryByRole("button", { name: /Neem contact op/i })).toBeNull();
		expect(screen.getByText(/Dit is jouw plaatsing/)).toBeTruthy();
	});

	it("shows disabled state when listing is expired", () => {
		const expired = {
			...baseListing,
			validUntil: Math.floor(Date.now() / 1000) - 86400,
		};
		render(<ListingContactBar listing={expired} viewerIsLoggedIn={true} viewerId={42} />);
		expect(screen.getByText(/niet meer actief/)).toBeTruthy();
	});

	it("opens inline message form when 'Neem contact op' clicked", () => {
		render(<ListingContactBar listing={baseListing} viewerIsLoggedIn={true} viewerId={42} />);
		const btn = screen.getByRole("button", { name: /Neem contact op/ });
		fireEvent.click(btn);
		const textarea = screen.getByLabelText(/Je bericht aan de ondernemer/);
		expect(textarea).toBeTruthy();
	});
});
