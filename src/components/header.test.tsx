// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// Mocks: next/navigation — Header uses usePathname for active-section
// detection and route-change close. Each test sets a pathname before rendering.
// ---------------------------------------------------------------------------
let currentPathname = "/";
vi.mock("next/navigation", () => ({
	usePathname: () => currentPathname,
}));

// next/image uses a real <img> in tests — swap for a plain img to avoid the
// Next.js image-loader branch complaining about dimensions.
vi.mock("next/image", () => ({
	default: (props: Record<string, unknown>) => {
		// biome-ignore lint/a11y/useAltText: alt is forwarded via props
		return <img {...(props as React.ImgHTMLAttributes<HTMLImageElement>)} />;
	},
}));

// Default auth-status: anonymous guest. Individual tests can override.
// `any` return-type on the factory keeps overrides (authenticated profile)
// assignable without type-narrowing on the first stub.
// biome-ignore lint/suspicious/noExplicitAny: test-only fetch-mock
const mockFetch = vi.fn<(...args: unknown[]) => Promise<any>>(() =>
	Promise.resolve({
		ok: true,
		json: () => Promise.resolve({ isAdmin: false, isProfileUser: false, profileName: null }),
	}),
);
vi.stubGlobal("fetch", mockFetch);

import Header, { NAV_SECTIONS, filterItems, isSectionActive, pathMatches } from "./header";

afterEach(() => {
	cleanup();
	currentPathname = "/";
	mockFetch.mockClear();
});

beforeEach(() => {
	// Reset to guest auth for every test.
	mockFetch.mockImplementation(() =>
		Promise.resolve({
			ok: true,
			json: () => Promise.resolve({ isAdmin: false, isProfileUser: false, profileName: null }),
		}),
	);
});

// ---------------------------------------------------------------------------
// Pure helper tests — no rendering, fast
// ---------------------------------------------------------------------------

describe("pathMatches", () => {
	it("matches home exactly", () => {
		expect(pathMatches("/", "/")).toBe(true);
		expect(pathMatches("/bedrijvengids", "/")).toBe(false);
	});

	it("matches nested paths under a href prefix", () => {
		expect(pathMatches("/community", "/community")).toBe(true);
		expect(pathMatches("/community/algemeen", "/community")).toBe(true);
		expect(pathMatches("/community/algemeen/thread-slug", "/community")).toBe(true);
	});

	it("does not confuse sibling paths with prefix-like names", () => {
		// `/communityx` should NOT match `/community`
		expect(pathMatches("/communityx", "/community")).toBe(false);
		// but `/community/x` should
		expect(pathMatches("/community/x", "/community")).toBe(true);
	});
});

describe("isSectionActive", () => {
	it("returns true when any section item matches the pathname", () => {
		const community = NAV_SECTIONS.find((s) => s.id === "community");
		expect(community).toBeTruthy();
		if (!community) return;
		expect(isSectionActive("/community/algemeen", community)).toBe(true);
		expect(isSectionActive("/vraag-en-aanbod", community)).toBe(true);
	});

	it("returns false for unrelated routes", () => {
		const community = NAV_SECTIONS.find((s) => s.id === "community");
		if (!community) return;
		expect(isSectionActive("/bedrijvengids", community)).toBe(false);
	});
});

describe("filterItems", () => {
	it("hides items requiring profile-auth for guests", () => {
		const items = [
			{ href: "/a", label: "A" },
			{ href: "/b", label: "B", requiresProfileAuth: true },
			{ href: "/c", label: "C", requiresGuest: true },
		];
		const guestResult = filterItems(items, false);
		expect(guestResult.map((i) => i.href)).toEqual(["/a", "/c"]);
		const authedResult = filterItems(items, true);
		expect(authedResult.map((i) => i.href)).toEqual(["/a", "/b"]);
	});
});

// ---------------------------------------------------------------------------
// Rendering tests
// ---------------------------------------------------------------------------

describe("Header — rendering", () => {
	it("renders all four top-level nav section buttons", async () => {
		render(<Header />);
		for (const section of NAV_SECTIONS) {
			const btn = screen.getByRole("button", { name: new RegExp(section.label, "i") });
			expect(btn).toBeTruthy();
			expect(btn.getAttribute("aria-haspopup")).toBe("menu");
			expect(btn.getAttribute("aria-expanded")).toBe("false");
		}
	});

	it("renders single Inloggen CTA for guest users (after auth status resolves)", async () => {
		render(<Header />);
		// Wait for the auth fetch to resolve and the single CTA to render.
		// Desktop nav + mobile-only both show an "Inloggen" link.
		await waitFor(() => {
			const links = screen.getAllByRole("link", { name: /^Inloggen$/i });
			expect(links.length).toBeGreaterThan(0);
		});
	});

	it("opens a dropdown on button click (aria-expanded flips to true)", () => {
		render(<Header />);
		const btn = screen.getByRole("button", { name: /Ontdekken/i });
		expect(btn.getAttribute("aria-expanded")).toBe("false");
		fireEvent.click(btn);
		expect(btn.getAttribute("aria-expanded")).toBe("true");
		// The menu should be present with role=menu
		const menu = screen.getByRole("menu", { name: /Ontdekken/i });
		expect(menu).toBeTruthy();
		// and contain the expected menu-item
		expect(screen.getByRole("menuitem", { name: /Bedrijvengids/i })).toBeTruthy();
	});

	it("toggles dropdown closed on second click", () => {
		render(<Header />);
		const btn = screen.getByRole("button", { name: /Ontdekken/i });
		fireEvent.click(btn);
		expect(btn.getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(btn);
		expect(btn.getAttribute("aria-expanded")).toBe("false");
	});

	it("closes dropdown on Escape keydown inside the menu", () => {
		render(<Header />);
		const btn = screen.getByRole("button", { name: /Community/i });
		fireEvent.click(btn);
		expect(btn.getAttribute("aria-expanded")).toBe("true");
		// Simulate Escape from inside the menu list.
		const menu = screen.getByRole("menu", { name: /Community/i });
		fireEvent.keyDown(menu, { key: "Escape" });
		expect(btn.getAttribute("aria-expanded")).toBe("false");
	});

	it("opens only one dropdown at a time (clicking a second closes the first)", () => {
		render(<Header />);
		const ontdekken = screen.getByRole("button", { name: /Ontdekken/i });
		const community = screen.getByRole("button", { name: /Community/i });
		fireEvent.click(ontdekken);
		expect(ontdekken.getAttribute("aria-expanded")).toBe("true");
		fireEvent.click(community);
		expect(ontdekken.getAttribute("aria-expanded")).toBe("false");
		expect(community.getAttribute("aria-expanded")).toBe("true");
	});

	it("marks the parent section button as active (font-semibold) when on a sub-route", () => {
		currentPathname = "/community/algemeen";
		render(<Header />);
		const communityBtn = screen.getByRole("button", { name: /Community/i });
		expect(communityBtn.className).toContain("font-semibold");
		// A non-matching section (Ontdekken) should NOT be marked active.
		const ontdekkenBtn = screen.getByRole("button", { name: /Ontdekken/i });
		expect(ontdekkenBtn.className).not.toContain("font-semibold");
	});

	it("hides profile-only subitems for guests and shows them for profile users", async () => {
		render(<Header />);
		fireEvent.click(screen.getByRole("button", { name: /Community/i }));
		// "Mijn abonnementen" requires profile auth — guest cannot see it.
		expect(screen.queryByRole("menuitem", { name: /Mijn abonnementen/i })).toBeNull();
		cleanup();

		// Re-render as profile user.
		mockFetch.mockImplementationOnce(() =>
			Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve({ isAdmin: false, isProfileUser: true, profileName: "Test Bedrijf" }),
			}),
		);
		render(<Header />);
		await waitFor(() => {
			// Once auth is loaded, Inloggen link should be replaced by profile dropdown.
			expect(screen.getByRole("button", { name: /Test Bedrijf/i })).toBeTruthy();
		});
		fireEvent.click(screen.getByRole("button", { name: /Community/i }));
		expect(screen.getByRole("menuitem", { name: /Mijn abonnementen/i })).toBeTruthy();
	});

	it("renders a profile dropdown (instead of login CTA) for authenticated profile users", async () => {
		mockFetch.mockImplementationOnce(() =>
			Promise.resolve({
				ok: true,
				json: () =>
					Promise.resolve({ isAdmin: false, isProfileUser: true, profileName: "Acme BV" }),
			}),
		);
		render(<Header />);
		await waitFor(() => {
			expect(screen.getByRole("button", { name: /Acme BV/i })).toBeTruthy();
		});
		// The Inloggen CTA should NOT render when logged in.
		const inlogCtas = screen.queryAllByRole("link", { name: /^Inloggen$/i });
		expect(inlogCtas.length).toBe(0);
	});

	it("opens dropdown via keyboard ArrowDown on the trigger button", () => {
		render(<Header />);
		const btn = screen.getByRole("button", { name: /Ontdekken/i });
		fireEvent.keyDown(btn, { key: "ArrowDown" });
		expect(btn.getAttribute("aria-expanded")).toBe("true");
	});
});
