"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

const menuLinks = [
	{ href: "/", label: "Home", icon: "home" },
	{ href: "/bedrijvengids", label: "Bedrijvengids", icon: "search" },
	{ href: "/de-kempen", label: "De Kempen", icon: "map" },
	{ href: "/nieuws", label: "Nieuws", icon: "newspaper" },
	{ href: "/evenementen", label: "Evenementen", icon: "calendar" },
	{ href: "/kennisbank", label: "Kennisbank", icon: "book" },
	{ href: "/ondernemersverenigingen", label: "Verenigingen", icon: "users" },
	{ href: "/over-ons", label: "Over ons", icon: "info" },
	{ href: "/over-ai", label: "Over AI", icon: "sparkles" },
	{ href: "/transparantie", label: "Transparantie", icon: "book" },
	{ href: "/contact", label: "Contact", icon: "mail" },
	{ href: "/hulp", label: "Hulp", icon: "help" },
	{ href: "/aanmelden", label: "Bedrijf toevoegen", icon: "plus" },
	{ href: "/profiel-claimen", label: "Profiel claimen", icon: "shield" },
] as const;

function SearchIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
			/>
		</svg>
	);
}

function MapPinIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
			/>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
			/>
		</svg>
	);
}

function NewspaperIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 0 1-2.25 2.25M16.5 7.5V18a2.25 2.25 0 0 0 2.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 0 0 2.25 2.25h13.5M6 7.5h3v3H6v-3Z"
			/>
		</svg>
	);
}

function MenuIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
			/>
		</svg>
	);
}

function CloseIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
		</svg>
	);
}

function HomeIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="m2.25 12 8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25"
			/>
		</svg>
	);
}

function CalendarIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
			/>
		</svg>
	);
}

function BookIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25"
			/>
		</svg>
	);
}

function UsersIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z"
			/>
		</svg>
	);
}

function InfoIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z"
			/>
		</svg>
	);
}

function MailIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75"
			/>
		</svg>
	);
}

function PlusIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
		</svg>
	);
}

function HelpIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z"
			/>
		</svg>
	);
}

function SparklesIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z"
			/>
		</svg>
	);
}

function ShieldIcon({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="none"
			viewBox="0 0 24 24"
			strokeWidth={1.5}
			stroke="currentColor"
		>
			<path
				strokeLinecap="round"
				strokeLinejoin="round"
				d="M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z"
			/>
		</svg>
	);
}

const menuIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
	home: HomeIcon,
	search: SearchIcon,
	map: MapPinIcon,
	newspaper: NewspaperIcon,
	calendar: CalendarIcon,
	book: BookIcon,
	users: UsersIcon,
	info: InfoIcon,
	mail: MailIcon,
	help: HelpIcon,
	plus: PlusIcon,
	shield: ShieldIcon,
	sparkles: SparklesIcon,
};

export default function MobileBottomNav() {
	const pathname = usePathname();
	const [menuOpen, setMenuOpen] = useState(false);

	const closeMenu = useCallback(() => setMenuOpen(false), []);

	// Close menu on route change
	// biome-ignore lint/correctness/useExhaustiveDependencies: close menu when pathname changes
	useEffect(() => {
		setMenuOpen(false);
	}, [pathname]);

	// Prevent body scroll when menu is open
	useEffect(() => {
		if (menuOpen) {
			document.body.style.overflow = "hidden";
		} else {
			document.body.style.overflow = "";
		}
		return () => {
			document.body.style.overflow = "";
		};
	}, [menuOpen]);

	// Don't show on admin or profile-dashboard pages. Deze early return staat ná
	// ALLE hooks (Rules of Hooks): stond hij ervóór, dan gaf navigeren naar een
	// verborgen route React #300 ("fewer hooks than expected").
	// NB: match exact "/profiel" of "/profiel/" — NIET "/profiel-claimen", want dat
	// is een publieke claim-pagina waar de nav juist zichtbaar moet blijven.
	if (
		pathname.startsWith("/admin") ||
		pathname === "/profiel" ||
		pathname.startsWith("/profiel/")
	) {
		return null;
	}

	const isSearchActive = pathname.startsWith("/bedrijvengids") || pathname.startsWith("/categorie");
	const isRegioActive = pathname.startsWith("/de-kempen") || pathname.startsWith("/regio");
	const isNieuwsActive =
		pathname.startsWith("/nieuws") ||
		pathname.startsWith("/evenementen") ||
		pathname.startsWith("/kennisbank");

	const isMenuLinkActive = (href: string) => {
		if (href === "/") return pathname === "/";
		return pathname.startsWith(href);
	};

	return (
		<>
			{/* Bottom Navigation Bar */}
			<nav
				className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white md:hidden"
				style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
				aria-label="Mobiele navigatie"
			>
				<div className="flex h-14 items-center justify-around">
					<Link
						href="/bedrijvengids"
						className={`flex flex-1 flex-col items-center justify-center gap-0.5 ${
							isSearchActive ? "text-[#0C7ABF]" : "text-gray-500"
						}`}
					>
						<SearchIcon className="h-5 w-5" />
						<span className="text-[10px] leading-tight">Zoeken</span>
					</Link>

					<Link
						href="/de-kempen"
						className={`flex flex-1 flex-col items-center justify-center gap-0.5 ${
							isRegioActive ? "text-[#0C7ABF]" : "text-gray-500"
						}`}
					>
						<MapPinIcon className="h-5 w-5" />
						<span className="text-[10px] leading-tight">Regio</span>
					</Link>

					<Link
						href="/nieuws"
						className={`flex flex-1 flex-col items-center justify-center gap-0.5 ${
							isNieuwsActive ? "text-[#0C7ABF]" : "text-gray-500"
						}`}
					>
						<NewspaperIcon className="h-5 w-5" />
						<span className="text-[10px] leading-tight">Nieuws</span>
					</Link>

					<button
						type="button"
						className={`flex flex-1 flex-col items-center justify-center gap-0.5 ${
							menuOpen ? "text-[#0C7ABF]" : "text-gray-500"
						}`}
						onClick={() => setMenuOpen(!menuOpen)}
						aria-expanded={menuOpen}
						aria-label={menuOpen ? "Menu sluiten" : "Menu openen"}
					>
						<MenuIcon className="h-5 w-5" />
						<span className="text-[10px] leading-tight">Menu</span>
					</button>
				</div>
			</nav>

			{/* Backdrop overlay */}
			{menuOpen && (
				<div
					className="fixed inset-0 z-40 bg-black/40 md:hidden"
					onClick={closeMenu}
					onKeyDown={(e) => {
						if (e.key === "Escape") closeMenu();
					}}
					aria-hidden="true"
				/>
			)}

			{/* Slide-up menu panel */}
			<div
				className={`fixed bottom-0 left-0 right-0 z-50 transform rounded-t-2xl bg-white shadow-xl transition-transform duration-300 ease-in-out md:hidden ${
					menuOpen ? "translate-y-0" : "translate-y-full"
				}`}
				style={{ paddingBottom: "env(safe-area-inset-bottom)", maxHeight: "80vh" }}
			>
				{/* Panel header */}
				<div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
					<span className="text-base font-semibold text-gray-900">Menu</span>
					<button
						type="button"
						onClick={closeMenu}
						className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
						aria-label="Menu sluiten"
					>
						<CloseIcon className="h-5 w-5" />
					</button>
				</div>

				{/* Menu links */}
				<div className="overflow-y-auto" style={{ maxHeight: "calc(80vh - 56px)" }}>
					{/* Prominent CTA */}
					<div className="border-b border-gray-100 px-4 py-3">
						<Link
							href="/profiel-claimen"
							onClick={closeMenu}
							className="flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#0C7ABF] px-4 py-3 text-[15px] font-semibold text-white"
						>
							<ShieldIcon className="h-5 w-5" />
							Profiel beheren — gratis
						</Link>
						<Link
							href="/profiel/login"
							onClick={closeMenu}
							className="mt-2 flex min-h-[44px] items-center justify-center text-sm font-medium text-gray-600 hover:text-gray-900"
						>
							Al een account? Inloggen
						</Link>
					</div>

					<nav className="px-2 py-2">
						{menuLinks
							.filter((l) => l.href !== "/profiel-claimen")
							.map((link) => {
								const IconComponent = menuIconMap[link.icon];
								const active = isMenuLinkActive(link.href);
								return (
									<Link
										key={link.href}
										href={link.href}
										onClick={closeMenu}
										className={`flex min-h-[48px] items-center gap-3 rounded-lg px-3 py-2.5 ${
											active
												? "bg-blue-50 font-medium text-[#0C7ABF]"
												: "text-gray-700 hover:bg-gray-50"
										}`}
									>
										{IconComponent && <IconComponent className="h-5 w-5 shrink-0" />}
										<span className="text-[15px]">{link.label}</span>
									</Link>
								);
							})}
					</nav>
				</div>
			</div>
		</>
	);
}
