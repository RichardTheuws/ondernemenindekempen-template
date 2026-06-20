// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ThreadSummary from "./ThreadSummary";

afterEach(cleanup);

describe("ThreadSummary", () => {
	it("renders nothing under threshold (default 20 comments)", () => {
		const { container } = render(<ThreadSummary commentCount={15} />);
		expect(container.firstChild).toBeNull();
	});

	it("renders when >= threshold", () => {
		render(<ThreadSummary commentCount={22} />);
		expect(screen.getByText("Samenvatting")).toBeTruthy();
	});

	it("uses custom minComments when provided", () => {
		const { container } = render(<ThreadSummary commentCount={10} minComments={5} />);
		expect(container.firstChild).not.toBeNull();
	});

	it("disappears after user clicks 'Verberg'", () => {
		const { container } = render(<ThreadSummary commentCount={30} />);
		const hideBtn = screen.getByRole("button", { name: /Sluit samenvatting/i });
		fireEvent.click(hideBtn);
		expect(container.firstChild).toBeNull();
	});
});
