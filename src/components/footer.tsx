import { readFileSync } from "node:fs";
import { join } from "node:path";
import Image from "next/image";
import Link from "next/link";
import AIDisclosure from "./ai-disclosure";
import NewsletterSignup from "./newsletter-signup";

// Versie wordt build-time ingelezen uit het VERSION bestand in de project root.
// Bewuste keuze: eenvoudig, synchroon tijdens module-init op server, geen extra
// env-var plumbing nodig. Update bij elke release via deze bestand + CHANGELOG.md.
const version = readFileSync(join(process.cwd(), "VERSION"), "utf-8").trim();

// Footer columns — balanced to ~4-6 items per column so no single column
// dominates the layout. Mirrors the Header dropdown groupings, minus auth
// items that do not belong in a footer (login, admin).
const ontdekkenLinks = [
	{ href: "/bedrijvengids", label: "Bedrijvengids" },
	{ href: "/de-kempen", label: "De Kempen" },
	{ href: "/kennisbank", label: "Kennisbank" },
	{ href: "/nieuws", label: "Nieuws" },
	{ href: "/evenementen", label: "Evenementen" },
	{ href: "/ondernemersverenigingen", label: "Verenigingen" },
];

const meedoenLinks = [
	{ href: "/community", label: "Community" },
	{ href: "/vraag-en-aanbod", label: "Vraag & aanbod" },
	{ href: "/profiel-claimen", label: "Profiel claimen" },
	{ href: "/roadmap", label: "Roadmap" },
	{ href: "/survey/richting", label: "Vragenlijst 2026" },
];

const overOidkLinks = [
	{ href: "/over-ons", label: "Over ons" },
	{ href: "/hulp", label: "Hulp" },
	{ href: "/contact", label: "Contact" },
	{ href: "/over-ai", label: "Over AI" },
	{ href: "/transparantie", label: "Transparantie" },
	{ href: "/ontwikkeling", label: "Ontwikkelingsgeschiedenis" },
];

const juridischLinks = [
	{ href: "/privacy", label: "Privacybeleid" },
	{ href: "/voorwaarden", label: "Algemene voorwaarden" },
];

export default function Footer() {
	return (
		<footer className="border-t border-gray-700 bg-gray-900 py-12">
			<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
				{/* Account CTA */}
				<div className="border-b border-gray-700 pb-8 mb-8">
					<div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
						<div>
							<h3 className="text-lg font-semibold text-white">Je bedrijf beheren?</h3>
							<p className="mt-1 text-sm text-gray-400">
								Beheer je profiel en werk je gegevens bij — gratis, zonder advertenties.
							</p>
						</div>
						<div className="flex w-full gap-3 sm:w-auto">
							<Link
								href="/profiel-claimen"
								className="flex-1 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-center text-sm font-medium text-white hover:bg-[#0A6BA8] sm:flex-none"
							>
								Profiel beheren
							</Link>
							<Link
								href="/profiel/login"
								className="flex-1 rounded-lg border border-gray-600 px-5 py-2.5 text-center text-sm font-medium text-gray-300 hover:border-gray-500 hover:text-white sm:flex-none"
							>
								Inloggen
							</Link>
						</div>
					</div>
				</div>

				{/* About + Facebook — compact intro above the link grid */}
				<div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
					<p className="max-w-xl text-sm text-gray-300">
						<span className="font-semibold text-white">Ondernemen in de Kempen</span> — de gratis,
						non-profit bedrijvengids voor ondernemers in de Kempen. Toegankelijk voor iedereen.
					</p>
					<a
						href="https://www.facebook.com/ondernemenindekempen/"
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex shrink-0 items-center gap-1.5 text-sm text-gray-400 transition-colors duration-150 hover:text-white"
					>
						<svg aria-hidden="true" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
							<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
						</svg>
						Volg ons op Facebook
					</a>
				</div>

				<div className="grid grid-cols-1 gap-8 md:grid-cols-4">
					{/* Ontdekken */}
					<div>
						<p className="text-sm font-semibold text-white">Ontdekken</p>
						<ul className="mt-2 space-y-2">
							{ontdekkenLinks.map((link) => (
								<li key={link.href}>
									<Link
										href={link.href}
										className="text-sm text-gray-400 transition-colors duration-150 hover:text-white"
									>
										{link.label}
									</Link>
								</li>
							))}
						</ul>
					</div>

					{/* Meedoen */}
					<div>
						<p className="text-sm font-semibold text-white">Meedoen</p>
						<ul className="mt-2 space-y-2">
							{meedoenLinks.map((link) => (
								<li key={link.href}>
									<Link
										href={link.href}
										className="text-sm text-gray-400 transition-colors duration-150 hover:text-white"
									>
										{link.label}
									</Link>
								</li>
							))}
						</ul>
					</div>

					{/* Over OIDK */}
					<div>
						<p className="text-sm font-semibold text-white">Over OIDK</p>
						<ul className="mt-2 space-y-2">
							{overOidkLinks.map((link) => (
								<li key={link.href}>
									<Link
										href={link.href}
										className="text-sm text-gray-400 transition-colors duration-150 hover:text-white"
									>
										{link.label}
									</Link>
								</li>
							))}
						</ul>
					</div>

					{/* Juridisch + Theuws */}
					<div>
						<p className="text-sm font-semibold text-white">Juridisch</p>
						<ul className="mt-2 space-y-2">
							{juridischLinks.map((link) => (
								<li key={link.href}>
									<Link
										href={link.href}
										className="text-sm text-gray-400 transition-colors duration-150 hover:text-white"
									>
										{link.label}
									</Link>
								</li>
							))}
						</ul>
						<div className="mt-6 flex items-center gap-2">
							<Image
								src="/theuws-logo.svg"
								alt="Theuws logo"
								width={20}
								height={20}
								className="h-5 w-5 brightness-0 invert"
							/>
							<p className="text-sm font-semibold text-white">Theuws-initiatief</p>
						</div>
						<p className="mt-2 text-sm text-gray-300">
							Een initiatief van{" "}
							<a
								href="https://theuws.com"
								className="text-gray-400 underline hover:text-white"
								target="_blank"
								rel="noopener noreferrer"
							>
								Richard Theuws
							</a>
							.
						</p>
					</div>
				</div>

				{/* Newsletter */}
				<div className="mt-8 border-t border-gray-700 pt-8">
					<div className="mx-auto max-w-md">
						<p className="text-center text-sm font-semibold text-white">Nieuwsbrief</p>
						<p className="mt-1 text-center text-xs text-gray-400">
							Maandelijks tips en nieuws voor ondernemers in de Kempen.
						</p>
						<NewsletterSignup compact className="mt-3" />
					</div>
				</div>

				{/* Bottom copyright */}
				<div className="mt-8 border-t border-gray-700 pt-8 text-center">
					<AIDisclosure variant="footer" className="mb-3" />
					<p className="text-xs text-gray-500">
						&copy; {new Date().getFullYear()} Ondernemen in de Kempen. Alle rechten voorbehouden.
					</p>
					<p className="mt-2 text-xs text-gray-500">
						Versie <span className="font-mono">v{version}</span>
						<span className="mx-1.5 text-gray-600" aria-hidden="true">
							·
						</span>
						<Link href="/ontwikkeling" className="underline underline-offset-2 hover:text-white">
							Ontwikkelingsgeschiedenis
						</Link>
					</p>
					<p className="mt-2 text-xs text-gray-500">
						Ook van de maker:{" "}
						<a
							href="https://reign-of-brabant.nl"
							target="_blank"
							rel="noopener noreferrer"
							className="underline underline-offset-2 hover:text-white"
						>
							Reign of Brabant
						</a>
					</p>
				</div>
			</div>
		</footer>
	);
}
