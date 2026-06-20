// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CountryFlag from "./CountryFlag";

afterEach(cleanup);

describe("CountryFlag", () => {
	it("renders NL flag with correct aria-label + SVG content", () => {
		const { container } = render(<CountryFlag country="nl" />);
		const el = screen.getByRole("img");
		expect(el.getAttribute("aria-label")).toBe("Nederland");
		expect(container.querySelector("svg")).not.toBeNull();
	});

	it("renders BE flag with correct aria-label", () => {
		render(<CountryFlag country="be" />);
		expect(screen.getByRole("img").getAttribute("aria-label")).toBe("België");
	});

	it("renders nothing for null/undefined country", () => {
		const { container } = render(<CountryFlag country={null} />);
		expect(container.firstChild).toBeNull();
	});

	it("renders nothing for unknown country value", () => {
		const { container } = render(
			// @ts-expect-error — intentionally passing an unsupported value
			<CountryFlag country="fr" />,
		);
		expect(container.firstChild).toBeNull();
	});
});
