// @vitest-environment jsdom
/**
 * Regressie: MobileBottomNav gaf React #300 ("rendered fewer hooks than
 * expected") bij client-navigatie naar een verborgen route, doordat de
 * "return null" vóór useCallback/useEffect stond. Bovendien matchte
 * startsWith("/profiel") óók "/profiel-claimen", waardoor élke claim-knop-klik
 * de hele pagina liet crashen (0 vereniging-claims op productie).
 *
 * Deze test borgt: (1) zichtbaarheid per route, (2) géén throw bij een reeks
 * route-transities (de hooks-volgorde moet stabiel zijn), (3) /profiel-claimen
 * blijft expliciet zichtbaar.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let currentPathname = "/";
vi.mock("next/navigation", () => ({
	usePathname: () => currentPathname,
}));
vi.mock("next/link", () => ({
	default: ({ children, href }: { children: React.ReactNode; href: string }) => (
		<a href={href}>{children}</a>
	),
}));

import MobileBottomNav from "./mobile-bottom-nav";

const NAV_LABEL = "Mobiele navigatie";

function renderAt(pathname: string) {
	currentPathname = pathname;
	return render(<MobileBottomNav />);
}

afterEach(() => {
	cleanup();
	currentPathname = "/";
});

describe("MobileBottomNav", () => {
	it("is zichtbaar op de publieke claim-pagina /profiel-claimen", () => {
		renderAt("/profiel-claimen");
		expect(screen.queryByLabelText(NAV_LABEL)).not.toBeNull();
	});

	it("is zichtbaar op /profiel-claimen/zoeken", () => {
		renderAt("/profiel-claimen/zoeken");
		expect(screen.queryByLabelText(NAV_LABEL)).not.toBeNull();
	});

	it("is zichtbaar op een gewone publieke route", () => {
		renderAt("/ondernemersverenigingen/validus-valkenswaard");
		expect(screen.queryByLabelText(NAV_LABEL)).not.toBeNull();
	});

	it("is verborgen op het profiel-dashboard /profiel", () => {
		renderAt("/profiel");
		expect(screen.queryByLabelText(NAV_LABEL)).toBeNull();
	});

	it("is verborgen op een sub-route van het profiel-dashboard", () => {
		renderAt("/profiel/bewerken");
		expect(screen.queryByLabelText(NAV_LABEL)).toBeNull();
	});

	it("is verborgen op /admin", () => {
		renderAt("/admin");
		expect(screen.queryByLabelText(NAV_LABEL)).toBeNull();
	});

	it("overleeft een reeks route-transities zonder hooks-fout (React #300)", () => {
		const { rerender } = renderAt("/ondernemersverenigingen/validus-valkenswaard");
		expect(screen.queryByLabelText(NAV_LABEL)).not.toBeNull();

		// Client-navigatie naar een verborgen route: dezelfde component-instantie
		// re-rendert. Met de oude early-return vóór de hooks gooide dit #300.
		for (const path of ["/profiel-claimen", "/profiel", "/profiel-claimen", "/admin", "/"]) {
			currentPathname = path;
			expect(() => rerender(<MobileBottomNav />)).not.toThrow();
		}
	});
});
