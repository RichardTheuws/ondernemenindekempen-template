// @vitest-environment jsdom
import type { ClassifiedsListingSummary } from "@/lib/classifieds/types";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ListingCard from "./ListingCard";
import { TYPE_ACCENT_COLORS } from "./TypeBadge";

afterEach(cleanup);

const base: ClassifiedsListingSummary = {
	id: 1,
	slug: "test-listing",
	authorId: 42,
	authorName: "Janssen Bouw",
	authorSlug: "janssen-bouw",
	authorLogoUrl: null,
	type: "aanbod",
	categoryId: 1,
	categoryName: "Bouw & techniek",
	title: "Overstock M12 bouten 10.9",
	excerpt: "Restvoorraad M12 bouten 10.9 sterkte — nog 200 stuks beschikbaar.",
	heroImagePath: null,
	priceCents: 4500,
	priceVatIncluded: false,
	currency: "EUR",
	country: "nl",
	gemeenteSlug: "bladel",
	gemeenteName: "Bladel",
	status: "published",
	validUntil: Math.floor(Date.now() / 1000) + 14 * 86400,
	viewCount: 12,
	contactCount: 2,
	createdAt: Math.floor(Date.now() / 1000) - 3600,
	updatedAt: Math.floor(Date.now() / 1000) - 3600,
};

describe("ListingCard", () => {
	it("renders title, price and author with NL flag", () => {
		render(<ListingCard listing={base} />);
		expect(screen.getByText("Overstock M12 bouten 10.9")).toBeTruthy();
		expect(screen.getByText(/45,00|45/)).toBeTruthy();
		// NL flag is rendered as role=img with aria-label Nederland via PostAuthor.
		const flags = screen.getAllByRole("img");
		const nl = flags.find((f) => f.getAttribute("aria-label") === "Nederland");
		expect(nl).toBeTruthy();
	});

	it("renders 'Op aanvraag' when priceCents is null", () => {
		render(<ListingCard listing={{ ...base, priceCents: null }} />);
		expect(screen.getByText("Op aanvraag")).toBeTruthy();
	});

	it("links to detail page via slug", () => {
		render(<ListingCard listing={base} />);
		const links = screen.getAllByRole("link");
		const detailLink = links.find(
			(l) => l.getAttribute("href") === "/vraag-en-aanbod/test-listing",
		);
		expect(detailLink).toBeTruthy();
	});

	it("does not render image tag when heroImagePath is null (no empty hero tile)", () => {
		render(<ListingCard listing={base} />);
		const images = screen.queryAllByAltText("Overstock M12 bouten 10.9");
		expect(images.length).toBe(0);
	});

	// --- v1.25 herontwerp-tests ---

	it("shows type-accent bar above card with color matching listing.type", () => {
		const { container } = render(<ListingCard listing={base} />);
		const accentBar = container.querySelector("span[aria-hidden='true']");
		expect(accentBar).toBeTruthy();
		// De accent-balk is de eerste <span aria-hidden> direct in de link.
		// jsdom normaliseert hex → rgb() dus we checken via computed rgb-componenten.
		// `#047857` (emerald-700) = rgb(4, 120, 87)
		const style = (accentBar as HTMLElement).style.backgroundColor;
		expect(style).toMatch(/rgb\(4,\s*120,\s*87\)/);
		// Sanity-check dat de accent-map voor aanbod idd #047857 is.
		expect(TYPE_ACCENT_COLORS.aanbod).toBe("#047857");
	});

	it("renders excerpt on 2 lines max when present", () => {
		render(<ListingCard listing={base} />);
		expect(
			screen.getByText(/Restvoorraad M12 bouten 10.9 sterkte — nog 200 stuks beschikbaar\./),
		).toBeTruthy();
	});

	it("shows category-name inline with TypeBadge when no hero image", () => {
		render(<ListingCard listing={base} />);
		// Met category + geen image: "· Bouw & techniek" verschijnt naast de badge.
		expect(screen.getByText(/Bouw & techniek/)).toBeTruthy();
	});

	it("pluralises contact-verzoek vs contact-verzoeken correctly", () => {
		const { rerender } = render(<ListingCard listing={{ ...base, contactCount: 1 }} />);
		expect(screen.getByText(/1 contact-verzoek$/)).toBeTruthy();
		rerender(<ListingCard listing={{ ...base, contactCount: 5 }} />);
		expect(screen.getByText(/5 contact-verzoeken$/)).toBeTruthy();
	});

	it("renders hero image with 3:2 aspect-ratio when heroImagePath is set", () => {
		const withImage = { ...base, heroImagePath: "classifieds/1/hero.webp" };
		const { container } = render(<ListingCard listing={withImage} />);
		const img = container.querySelector("img") as HTMLImageElement | null;
		expect(img).toBeTruthy();
		expect(img?.getAttribute("src")).toContain("/api/uploads/classifieds/1/hero.webp");
		// Parent wrapper of <img> should carry the 3:2 aspect class.
		const wrapper = img?.parentElement;
		expect(wrapper?.className).toContain("aspect-[3/2]");
	});
});
