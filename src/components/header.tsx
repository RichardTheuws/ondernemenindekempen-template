"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface NavItem {
	href: string;
	label: string;
	description?: string;
	/** Only show when user has a profile session */
	requiresProfileAuth?: boolean;
	/** Only show when user has NO profile session */
	requiresGuest?: boolean;
}

export interface NavSection {
	id: string;
	label: string;
	items: NavItem[];
}

interface AuthStatus {
	isAdmin: boolean;
	isProfileUser: boolean;
	profileName: string | null;
}

// ---------------------------------------------------------------------------
// Nav config — one source of truth for the desktop dropdown nav.
// Grouped so "Vraag & aanbod" and other long labels never need to fit on a
// single horizontal line. Sub-items are rendered in a 2-column panel when
// there are 5+ items, else 1 column.
// ---------------------------------------------------------------------------

const NAV_SECTIONS: NavSection[] = [
	{
		id: "ontdekken",
		label: "Ontdekken",
		items: [
			{ href: "/bedrijvengids", label: "Bedrijvengids" },
			{ href: "/de-kempen", label: "De Kempen" },
			{ href: "/kennisbank", label: "Kennisbank" },
			{ href: "/nieuws", label: "Nieuws" },
			{ href: "/evenementen", label: "Evenementen" },
			{ href: "/ondernemersverenigingen", label: "Verenigingen" },
		],
	},
	{
		id: "community",
		label: "Community",
		items: [
			{ href: "/community", label: "Forum" },
			{ href: "/vraag-en-aanbod", label: "Vraag & aanbod" },
			{ href: "/community/moderatie-log", label: "Moderatie-log" },
			{
				href: "/community/mijn-abonnementen",
				label: "Mijn abonnementen",
				requiresProfileAuth: true,
			},
		],
	},
	{
		id: "meedoen",
		label: "Meedoen",
		items: [
			{ href: "/profiel-claimen", label: "Profiel claimen" },
			{ href: "/aanmelden", label: "Nieuw bedrijf toevoegen" },
			{ href: "/roadmap", label: "Roadmap" },
			{ href: "/survey/richting", label: "Vragenlijst 2026" },
		],
	},
];

// ---------------------------------------------------------------------------
// Small chevron icon for dropdown indicator
// ---------------------------------------------------------------------------

function ChevronIcon({ className, open }: { className?: string; open?: boolean }) {
	return (
		<svg
			aria-hidden="true"
			className={`${className ?? ""} transition-transform duration-150 ${open ? "rotate-180" : ""}`}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={2}
			stroke="currentColor"
		>
			<path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
		</svg>
	);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Returns true when the current pathname matches the given href (either exact
 * for "/" or starts-with for everything else). Used both for sub-item active
 * state and to derive whether the parent dropdown button should highlight.
 */
function pathMatches(pathname: string, href: string): boolean {
	if (href === "/") return pathname === "/";
	return pathname === href || pathname.startsWith(`${href}/`);
}

function isSectionActive(pathname: string, section: NavSection): boolean {
	return section.items.some((item) => pathMatches(pathname, item.href));
}

function filterItems(items: NavItem[], isProfileUser: boolean): NavItem[] {
	return items.filter((item) => {
		if (item.requiresProfileAuth && !isProfileUser) return false;
		if (item.requiresGuest && isProfileUser) return false;
		return true;
	});
}

// ---------------------------------------------------------------------------
// Dropdown component — one per top-level section
// ---------------------------------------------------------------------------

interface NavDropdownProps {
	section: NavSection;
	items: NavItem[];
	active: boolean;
	isOpen: boolean;
	onOpen: () => void;
	onClose: () => void;
	onToggle: () => void;
}

function NavDropdown({
	section,
	items,
	active,
	isOpen,
	onOpen,
	onClose,
	onToggle,
}: NavDropdownProps) {
	const buttonRef = useRef<HTMLButtonElement | null>(null);
	const menuRef = useRef<HTMLUListElement | null>(null);
	const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const twoColumns = items.length >= 5;

	// Hover-intent: kleine delay voor sluiten zodat muis-beweging tussen
	// button en panel (schuin, snelle muis) de dropdown niet laat flickeren.
	const scheduleClose = () => {
		if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
		closeTimeoutRef.current = setTimeout(() => {
			onClose();
			closeTimeoutRef.current = null;
		}, 180);
	};
	const cancelClose = () => {
		if (closeTimeoutRef.current) {
			clearTimeout(closeTimeoutRef.current);
			closeTimeoutRef.current = null;
		}
	};
	const handleOpen = () => {
		cancelClose();
		onOpen();
	};

	const handleButtonKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
		if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			onOpen();
			// Focus the first menu item on next tick (after render).
			setTimeout(() => {
				const first = menuRef.current?.querySelector<HTMLAnchorElement>('a[role="menuitem"]');
				first?.focus();
			}, 0);
		} else if (e.key === "Escape") {
			onClose();
		}
	};

	const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
		const menuItems = menuRef.current?.querySelectorAll<HTMLAnchorElement>('a[role="menuitem"]');
		if (!menuItems || menuItems.length === 0) return;
		const current = document.activeElement as HTMLElement | null;
		const idx = Array.from(menuItems).indexOf(current as HTMLAnchorElement);

		if (e.key === "Escape") {
			e.preventDefault();
			onClose();
			buttonRef.current?.focus();
		} else if (e.key === "ArrowDown") {
			e.preventDefault();
			const next = idx < 0 ? 0 : (idx + 1) % menuItems.length;
			menuItems[next]?.focus();
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			const prev = idx <= 0 ? menuItems.length - 1 : idx - 1;
			menuItems[prev]?.focus();
		} else if (e.key === "Home") {
			e.preventDefault();
			menuItems[0]?.focus();
		} else if (e.key === "End") {
			e.preventDefault();
			menuItems[menuItems.length - 1]?.focus();
		} else if (e.key === "Tab") {
			// Let Tab move out of the menu; close the dropdown when it does.
			onClose();
		}
	};

	return (
		<div
			className="relative"
			onMouseEnter={handleOpen}
			onMouseLeave={scheduleClose}
			data-nav-section={section.id}
		>
			<button
				ref={buttonRef}
				type="button"
				aria-haspopup="menu"
				aria-expanded={isOpen}
				aria-controls={`nav-menu-${section.id}`}
				onClick={onToggle}
				onKeyDown={handleButtonKeyDown}
				className={`inline-flex items-center gap-1 rounded-md px-1 py-1 text-sm transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2 ${
					active ? "font-semibold text-gray-900" : "font-medium text-gray-600 hover:text-gray-900"
				}`}
			>
				{section.label}
				<ChevronIcon className="h-3.5 w-3.5" open={isOpen} />
			</button>

			{isOpen && (
				<div
					// Geen margin-top: de div begint exact onder de button (`top-full`).
					// `pt-3` maakt een invisible hover-bridge BINNEN de div zodat muis-
					// beweging van button → panel nooit een gap kruist.
					className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3"
				>
					<ul
						id={`nav-menu-${section.id}`}
						ref={menuRef}
						role="menu"
						aria-label={section.label}
						onKeyDown={handleMenuKeyDown}
						className={`min-w-[240px] rounded-xl border border-gray-200 bg-[#FDF8F3] p-2 shadow-lg shadow-gray-900/5 ring-1 ring-black/5 ${
							twoColumns ? "grid grid-cols-2 gap-x-1" : ""
						}`}
					>
						{items.map((item) => (
							<li key={item.href} role="presentation">
								<Link
									href={item.href}
									role="menuitem"
									onClick={onClose}
									className="block rounded-lg px-3 py-2 text-sm leading-snug text-gray-700 hover:bg-white hover:text-[#0C7ABF] focus:outline-none focus-visible:bg-white focus-visible:text-[#0C7ABF] focus-visible:ring-2 focus-visible:ring-[#0C7ABF]"
								>
									{item.label}
								</Link>
							</li>
						))}
					</ul>
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// Profile dropdown (shown when logged in)
// ---------------------------------------------------------------------------

function ProfileDropdown({
	authStatus,
	isOpen,
	onOpen,
	onClose,
	onToggle,
}: {
	authStatus: AuthStatus;
	isOpen: boolean;
	onOpen: () => void;
	onClose: () => void;
	onToggle: () => void;
}) {
	const buttonRef = useRef<HTMLButtonElement | null>(null);
	const menuRef = useRef<HTMLUListElement | null>(null);
	const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const displayName = authStatus.profileName || "Mijn account";

	const scheduleClose = () => {
		if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
		closeTimeoutRef.current = setTimeout(() => {
			onClose();
			closeTimeoutRef.current = null;
		}, 180);
	};
	const cancelClose = () => {
		if (closeTimeoutRef.current) {
			clearTimeout(closeTimeoutRef.current);
			closeTimeoutRef.current = null;
		}
	};
	const handleOpen = () => {
		cancelClose();
		onOpen();
	};

	const handleButtonKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
		if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
			e.preventDefault();
			onOpen();
			setTimeout(() => {
				const first = menuRef.current?.querySelector<HTMLAnchorElement>('a[role="menuitem"]');
				first?.focus();
			}, 0);
		} else if (e.key === "Escape") {
			onClose();
		}
	};

	const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
		if (e.key === "Escape") {
			e.preventDefault();
			onClose();
			buttonRef.current?.focus();
		} else if (e.key === "Tab") {
			onClose();
		}
	};

	return (
		<div className="relative" onMouseEnter={handleOpen} onMouseLeave={scheduleClose}>
			<button
				ref={buttonRef}
				type="button"
				aria-haspopup="menu"
				aria-expanded={isOpen}
				aria-controls="nav-menu-profile"
				onClick={onToggle}
				onKeyDown={handleButtonKeyDown}
				className="inline-flex max-w-[180px] items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 transition-colors duration-150 hover:border-gray-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2"
			>
				<span className="truncate">{displayName}</span>
				<ChevronIcon className="h-3.5 w-3.5 shrink-0" open={isOpen} />
			</button>

			{isOpen && (
				<div className="absolute right-0 top-full z-50 pt-3">
					<ul
						id="nav-menu-profile"
						ref={menuRef}
						role="menu"
						aria-label="Mijn account"
						onKeyDown={handleMenuKeyDown}
						className="min-w-[200px] rounded-xl border border-gray-200 bg-[#FDF8F3] p-2 shadow-lg shadow-gray-900/5 ring-1 ring-black/5"
					>
						{authStatus.isProfileUser && (
							<li role="presentation">
								<a
									href="/profiel"
									role="menuitem"
									className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-white hover:text-[#0C7ABF] focus:outline-none focus-visible:bg-white focus-visible:text-[#0C7ABF] focus-visible:ring-2 focus-visible:ring-[#0C7ABF]"
								>
									Mijn profiel
								</a>
							</li>
						)}
						{authStatus.isAdmin && (
							<li role="presentation">
								<a
									href="/admin"
									role="menuitem"
									className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-white hover:text-[#0C7ABF] focus:outline-none focus-visible:bg-white focus-visible:text-[#0C7ABF] focus-visible:ring-2 focus-visible:ring-[#0C7ABF]"
								>
									Admin
								</a>
							</li>
						)}
						<li role="presentation">
							<a
								href="/profiel/uitloggen"
								role="menuitem"
								className="block rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-white hover:text-[#0C7ABF] focus:outline-none focus-visible:bg-white focus-visible:text-[#0C7ABF] focus-visible:ring-2 focus-visible:ring-[#0C7ABF]"
							>
								Uitloggen
							</a>
						</li>
					</ul>
				</div>
			)}
		</div>
	);
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

export default function Header() {
	const pathname = usePathname();
	const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
	const [authLoaded, setAuthLoaded] = useState(false);
	// Which dropdown (section.id or "profile") is currently open. Only one at a time.
	const [openKey, setOpenKey] = useState<string | null>(null);
	const headerRef = useRef<HTMLElement | null>(null);

	// Load auth status once on mount.
	useEffect(() => {
		fetch("/api/auth/status")
			.then((r) => r.json())
			.then((data: AuthStatus) => {
				setAuthStatus(data);
				setAuthLoaded(true);
			})
			.catch(() => {
				setAuthStatus({ isAdmin: false, isProfileUser: false, profileName: null });
				setAuthLoaded(true);
			});
	}, []);

	// Close any open dropdown when the route changes.
	// biome-ignore lint/correctness/useExhaustiveDependencies: close on navigation
	useEffect(() => {
		setOpenKey(null);
	}, [pathname]);

	// Close on outside click.
	useEffect(() => {
		if (openKey === null) return;
		const handler = (e: MouseEvent) => {
			if (!headerRef.current) return;
			if (!headerRef.current.contains(e.target as Node)) {
				setOpenKey(null);
			}
		};
		document.addEventListener("mousedown", handler);
		return () => document.removeEventListener("mousedown", handler);
	}, [openKey]);

	// Close on Escape anywhere.
	useEffect(() => {
		if (openKey === null) return;
		const handler = (e: KeyboardEvent) => {
			if (e.key === "Escape") setOpenKey(null);
		};
		document.addEventListener("keydown", handler);
		return () => document.removeEventListener("keydown", handler);
	}, [openKey]);

	const isProfileUser = !!authStatus?.isProfileUser;

	const openSection = useCallback((id: string) => setOpenKey(id), []);
	const closeAll = useCallback(() => setOpenKey(null), []);
	const toggleSection = useCallback(
		(id: string) => setOpenKey((prev) => (prev === id ? null : id)),
		[],
	);

	return (
		<header
			ref={headerRef}
			className="sticky top-0 z-50 border-b border-gray-200 bg-[#FAFAF8]/95 backdrop-blur"
		>
			<div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
				{/* Logo + Wordmark */}
				<Link href="/" className="flex items-center gap-2">
					<Image
						src="/theuws-logo.svg"
						alt="Ondernemen in de Kempen logo"
						width={20}
						height={20}
						className="h-5 w-5"
					/>
					<span className="text-base font-bold text-gray-900 sm:text-lg">
						Ondernemen in de Kempen
					</span>
				</Link>

				{/* Desktop Navigation — dropdowns per section */}
				<nav aria-label="Hoofdnavigatie" className="hidden items-center gap-5 md:flex lg:gap-7">
					{NAV_SECTIONS.map((section) => {
						const visibleItems = filterItems(section.items, isProfileUser);
						if (visibleItems.length === 0) return null;
						return (
							<NavDropdown
								key={section.id}
								section={section}
								items={visibleItems}
								active={isSectionActive(pathname, section)}
								isOpen={openKey === section.id}
								onOpen={() => openSection(section.id)}
								onClose={closeAll}
								onToggle={() => toggleSection(section.id)}
							/>
						);
					})}

					{/* Right-hand auth area — één CTA ("Inloggen" voor gasten; de login-
					    page linkt door naar aanmelden voor nieuwe ondernemers). */}
					<div className="ml-2 flex items-center border-l border-gray-200 pl-4">
						{authLoaded && authStatus && (authStatus.isAdmin || authStatus.isProfileUser) ? (
							<ProfileDropdown
								authStatus={authStatus}
								isOpen={openKey === "profile"}
								onOpen={() => openSection("profile")}
								onClose={closeAll}
								onToggle={() => toggleSection("profile")}
							/>
						) : (
							<Link
								href="/profiel/login"
								className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors duration-150 hover:bg-[#0A6BA8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2"
							>
								Inloggen
							</Link>
						)}
					</div>
				</nav>

				{/* Mobile — bottom nav handles full navigation; only show a simple
				    CTA here. No hamburger, no duplicate menu. */}
				<div className="flex items-center gap-2 md:hidden">
					{authLoaded && !isProfileUser && (
						<Link
							href="/profiel/login"
							className="rounded-lg bg-[#0C7ABF] px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-[#0A6BA8]"
						>
							Inloggen
						</Link>
					)}
				</div>
			</div>
		</header>
	);
}

// Exported for tests
export { NAV_SECTIONS, isSectionActive, pathMatches, filterItems };
