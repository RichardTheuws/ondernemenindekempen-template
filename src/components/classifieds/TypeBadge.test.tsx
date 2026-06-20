// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import TypeBadge, { TYPE_ACCENT_COLORS, TYPE_ICONS } from "./TypeBadge";

afterEach(cleanup);

describe("TypeBadge", () => {
	it("renders all 5 listing types with their label", () => {
		const types = ["aanbod", "vraag", "samenwerking", "overstock", "overflow"] as const;
		const expectedLabels: Record<(typeof types)[number], string> = {
			aanbod: "Aanbod",
			vraag: "Vraag",
			samenwerking: "Samenwerking",
			overstock: "Overstock",
			overflow: "Overflow-werk",
		};
		for (const t of types) {
			cleanup();
			render(<TypeBadge type={t} />);
			expect(screen.getByText(expectedLabels[t])).toBeTruthy();
		}
	});

	it("applies compact variant sizing", () => {
		const { container } = render(<TypeBadge type="aanbod" variant="compact" />);
		const badge = container.firstChild as HTMLElement;
		expect(badge.className).toContain("text-[11px]");
	});

	// --- v1.25 herontwerp-tests ---

	it("exports TYPE_ACCENT_COLORS record with all 5 types", () => {
		expect(TYPE_ACCENT_COLORS.aanbod).toBeTruthy();
		expect(TYPE_ACCENT_COLORS.vraag).toBeTruthy();
		expect(TYPE_ACCENT_COLORS.samenwerking).toBeTruthy();
		expect(TYPE_ACCENT_COLORS.overstock).toBeTruthy();
		expect(TYPE_ACCENT_COLORS.overflow).toBeTruthy();
		// Each accent color is a valid hex string.
		for (const color of Object.values(TYPE_ACCENT_COLORS)) {
			expect(color).toMatch(/^#[0-9A-F]{6}$/i);
		}
	});

	it("exports TYPE_ICONS record with emoji per type", () => {
		expect(TYPE_ICONS.aanbod).toBe("📦");
		expect(TYPE_ICONS.vraag).toBe("❓");
		expect(TYPE_ICONS.samenwerking).toBe("🤝");
		expect(TYPE_ICONS.overstock).toBe("📊");
		expect(TYPE_ICONS.overflow).toBe("🔄");
	});

	it("applies solid variant with semibold font-weight", () => {
		const { container } = render(<TypeBadge type="aanbod" variant="solid" />);
		const badge = container.firstChild as HTMLElement;
		expect(badge.className).toContain("font-semibold");
	});
});
