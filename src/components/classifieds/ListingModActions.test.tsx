// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ListingModActions from "./ListingModActions";

afterEach(cleanup);

describe("ListingModActions", () => {
	it("renders nothing when user is not a moderator", () => {
		const { container } = render(
			<ListingModActions listingId={1} listingSlug="test" viewerIsModerator={false} />,
		);
		expect(container.firstChild).toBeNull();
	});

	it("renders mod-menu when user is a moderator", () => {
		render(<ListingModActions listingId={1} listingSlug="test" viewerIsModerator={true} />);
		expect(screen.getByText(/Moderator-menu/)).toBeTruthy();
		// The 3 mod actions become visible after opening <details>.
		expect(screen.getByText(/Verberg plaatsing/)).toBeTruthy();
		expect(screen.getByText(/Sluit plaatsing/)).toBeTruthy();
		expect(screen.getByText(/Maak rapport aan/)).toBeTruthy();
	});
});
