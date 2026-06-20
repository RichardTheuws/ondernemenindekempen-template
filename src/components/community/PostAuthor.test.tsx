// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PostAuthor from "./PostAuthor";

afterEach(cleanup);

describe("PostAuthor", () => {
	it("renders name and NL flag", () => {
		render(
			<PostAuthor
				name="Janssen Bouw"
				slug="janssen-bouw"
				logoUrl={null}
				city="Bladel"
				country="nl"
				createdAt={Math.floor(Date.now() / 1000) - 3600}
			/>,
		);
		expect(screen.getByText("Janssen Bouw")).toBeTruthy();
		expect(screen.getByText("Bladel")).toBeTruthy();
		// Flag renders with role=img + aria-label Nederland
		expect(screen.getByRole("img").getAttribute("aria-label")).toBe("Nederland");
	});

	it("renders without flag when country is null", () => {
		render(
			<PostAuthor
				name="Peters Bouw"
				slug="peters-bouw"
				logoUrl={null}
				city="Bergeijk"
				country={null}
				createdAt={Math.floor(Date.now() / 1000)}
			/>,
		);
		expect(screen.queryByRole("img")).toBeNull();
	});

	it("renders anonymous author without link", () => {
		render(
			<PostAuthor
				name="Anoniem lid"
				slug={null}
				logoUrl={null}
				city="Bladel"
				country={null}
				createdAt={Math.floor(Date.now() / 1000)}
			/>,
		);
		expect(screen.getByText("Anoniem lid")).toBeTruthy();
		// Should be in a span, not an anchor — link not present
		expect(screen.queryByRole("link", { name: /Anoniem/ })).toBeNull();
	});
});
