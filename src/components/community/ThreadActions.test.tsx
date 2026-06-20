// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ThreadActions from "./ThreadActions";

afterEach(cleanup);

describe("ThreadActions mod-menu", () => {
	it("does not render anything when viewer is not logged in", () => {
		const { container } = render(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={false}
				viewerIsModerator={false}
			/>,
		);
		expect(container.firstChild).toBeNull();
	});

	it("renders subscribe + meld, but NOT moderator-menu for normal user", () => {
		render(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={true}
				viewerIsModerator={false}
			/>,
		);
		expect(screen.getByRole("button", { name: /Meld/i })).toBeTruthy();
		expect(screen.queryByText(/Moderator-menu/)).toBeNull();
	});

	it("renders moderator-menu summary when viewerIsModerator=true", () => {
		render(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={true}
				viewerIsModerator={true}
			/>,
		);
		expect(screen.getByText(/Moderator-menu/)).toBeTruthy();
	});

	it("shows 'Vergrendel thread' label when thread is not locked", () => {
		render(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={true}
				viewerIsModerator={true}
				isLocked={false}
			/>,
		);
		expect(screen.getByText(/Vergrendel thread/)).toBeTruthy();
	});

	it("shows 'Ontgrendel thread' label when thread is locked", () => {
		render(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={true}
				viewerIsModerator={true}
				isLocked={true}
			/>,
		);
		expect(screen.getByText(/Ontgrendel thread/)).toBeTruthy();
	});

	it("shows 'Vastpinnen' when not pinned and 'Maak los' when pinned", () => {
		const { rerender } = render(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={true}
				viewerIsModerator={true}
				isPinned={false}
			/>,
		);
		expect(screen.getByText(/Vastpinnen/)).toBeTruthy();
		rerender(
			<ThreadActions
				threadId={1}
				subscription={null}
				viewerIsLoggedIn={true}
				viewerIsModerator={true}
				isPinned={true}
			/>,
		);
		expect(screen.getByText(/Maak los/)).toBeTruthy();
	});
});
