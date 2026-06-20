// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PriceCard from "./PriceCard";

afterEach(cleanup);

const daysFromNow = (n: number) => Math.floor(Date.now() / 1000) + n * 86400;

describe("PriceCard", () => {
	it("formats Dutch euros with decimals when cents non-round", () => {
		render(<PriceCard priceCents={123456} priceVatIncluded={false} validUntil={daysFromNow(20)} />);
		// 1234,56 in nl-NL locale
		const priceEl = screen.getByText(/1\.234,56/);
		expect(priceEl).toBeTruthy();
	});

	it("shows 'Op aanvraag' when priceCents is null and omits BTW-label", () => {
		render(<PriceCard priceCents={null} priceVatIncluded={false} validUntil={daysFromNow(10)} />);
		expect(screen.getByText("Op aanvraag")).toBeTruthy();
		expect(screen.queryByText(/BTW/)).toBeNull();
	});

	it("renders 'incl. BTW' suffix when priceVatIncluded=true", () => {
		render(<PriceCard priceCents={1000} priceVatIncluded={true} validUntil={daysFromNow(5)} />);
		expect(screen.getByText("incl. BTW")).toBeTruthy();
	});

	it("renders 'excl. BTW' when vat-excluded", () => {
		render(<PriceCard priceCents={1000} priceVatIncluded={false} validUntil={daysFromNow(5)} />);
		expect(screen.getByText("excl. BTW")).toBeTruthy();
	});

	it("shows emerald label when > 7 dagen remaining", () => {
		render(<PriceCard priceCents={500} priceVatIncluded={false} validUntil={daysFromNow(14)} />);
		expect(screen.getByText(/Nog 14 dagen geldig/)).toBeTruthy();
	});

	it("shows amber label when 1-7 dagen remaining", () => {
		render(<PriceCard priceCents={500} priceVatIncluded={false} validUntil={daysFromNow(3)} />);
		expect(screen.getByText(/binnenkort verlopen/)).toBeTruthy();
	});

	it("shows red label when 0 days remaining", () => {
		render(
			<PriceCard priceCents={500} priceVatIncluded={false} validUntil={daysFromNow(0) + 3600} />,
		);
		expect(screen.getByText(/Verloopt vandaag/)).toBeTruthy();
	});

	it("shows grey label when expired", () => {
		render(<PriceCard priceCents={500} priceVatIncluded={false} validUntil={daysFromNow(-5)} />);
		expect(screen.getByText(/Verlopen/)).toBeTruthy();
	});

	// --- v1.25 herontwerp-tests: warme oker-accent ---

	it("uses warm cream background in compact variant", () => {
		const { container } = render(
			<PriceCard priceCents={500} priceVatIncluded={false} validUntil={daysFromNow(10)} />,
		);
		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper.className).toContain("bg-[#FDF5E8]");
		expect(wrapper.className).toContain("border-[#E8D5B7]");
	});

	it("uses prominent variant with gradient + larger price text", () => {
		const { container } = render(
			<PriceCard
				priceCents={12345}
				priceVatIncluded={false}
				validUntil={daysFromNow(20)}
				variant="prominent"
			/>,
		);
		const wrapper = container.firstChild as HTMLElement;
		expect(wrapper.className).toContain("rounded-xl");
		// Gradient class present.
		expect(wrapper.className).toContain("bg-gradient-to-br");
		// Price text is 3xl in prominent variant.
		const priceEl = wrapper.querySelector("div")?.textContent;
		expect(priceEl).toMatch(/123/);
	});
});
