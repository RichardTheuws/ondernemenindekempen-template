import NewsletterSignup from "@/components/newsletter-signup";
import WaaromGratisNoot from "@/components/waarom-gratis-noot";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

const description =
	"Schrijf je in voor de nieuwsbrief van Ondernemen in de Kempen. Maandelijks tips, artikelen en nieuws voor ondernemers.";

export const metadata: Metadata = {
	title: "Nieuwsbrief",
	description,
	alternates: { canonical: "/nieuwsbrief" },
	openGraph: {
		title: "Nieuwsbrief — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/nieuwsbrief`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
				width: 1200,
				height: 630,
				alt: "Nieuwsbrief Ondernemen in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Nieuwsbrief — Ondernemen in de Kempen",
		description,
		images: [`${SITE_URL}/uploads/pages/og-homepage.webp`],
	},
};

export default function NieuwsbriefPage() {
	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Breadcrumb */}
			<nav aria-label="Breadcrumb" className="mb-8">
				<ol className="flex items-center gap-2 text-sm text-gray-500">
					<li>
						<Link href="/" className="hover:text-gray-700">
							Home
						</Link>
					</li>
					<li>
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</li>
					<li className="font-medium text-gray-900">Nieuwsbrief</li>
				</ol>
			</nav>

			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Nieuwsbrief</h1>
			<p className="mt-4 text-gray-600">
				Blijf op de hoogte van het laatste nieuws voor ondernemers in de Kempen. Onze nieuwsbrief
				bevat maandelijks:
			</p>

			<ul className="mt-4 space-y-2 text-sm text-gray-600">
				<li className="flex items-start gap-2">
					<svg
						aria-hidden="true"
						className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={2}
						stroke="currentColor"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
					</svg>
					Nieuwe artikelen en tips uit de Kennisbank
				</li>
				<li className="flex items-start gap-2">
					<svg
						aria-hidden="true"
						className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={2}
						stroke="currentColor"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
					</svg>
					Nieuw aangemelde bedrijven in de regio
				</li>
				<li className="flex items-start gap-2">
					<svg
						aria-hidden="true"
						className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={2}
						stroke="currentColor"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
					</svg>
					Regionale ondernemersnieuwtjes en evenementen
				</li>
				<li className="flex items-start gap-2">
					<svg
						aria-hidden="true"
						className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={2}
						stroke="currentColor"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
					</svg>
					Subsidie- en financieringsmogelijkheden
				</li>
			</ul>

			<div className="mt-8">
				<NewsletterSignup />
			</div>

			<WaaromGratisNoot className="mt-4" />

			<p className="mt-6 text-xs text-gray-400">
				Je kunt zich op elk moment weer afmelden via de link in de nieuwsbrief. Wij gaan zorgvuldig
				om met je gegevens conform ons{" "}
				<Link href="/privacy" className="underline underline-offset-4">
					privacybeleid
				</Link>
				.
			</p>
		</div>
	);
}
