import AIDisclosure from "@/components/ai-disclosure";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Contact",
	description:
		"Neem contact op met Ondernemen in de Kempen voor vragen, suggesties of samenwerkingen.",
	alternates: { canonical: "/contact" },
	openGraph: {
		title: "Contact — Ondernemen in de Kempen",
		description:
			"Neem contact op met Ondernemen in de Kempen voor vragen, suggesties of samenwerkingen.",
		url: `${SITE_URL}/contact`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-contact.webp`,
				width: 1200,
				height: 630,
				alt: "Neem contact op met Ondernemen in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Contact — Ondernemen in de Kempen",
		description:
			"Neem contact op met Ondernemen in de Kempen voor vragen, suggesties of samenwerkingen.",
		images: [`${SITE_URL}/uploads/pages/og-contact.webp`],
	},
};

export default async function ContactPage() {
	await trackPageView("/contact");
	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Contact</h1>
			<p className="mt-4 text-gray-600">
				Heb je vragen, suggesties of wil je samenwerken? Neem gerust contact op. Bekijk ook onze{" "}
				<Link
					href="/hulp"
					className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					veelgestelde vragen
				</Link>{" "}
				voor snelle antwoorden.
			</p>

			<div className="mt-6">
				<AIDisclosure variant="contact" />
			</div>

			<div className="mt-8 grid gap-6 sm:grid-cols-2">
				{/* General contact */}
				<div className="rounded-lg border border-gray-200 bg-white p-6">
					<div className="flex items-center gap-3">
						<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
							<svg
								aria-hidden="true"
								className="h-5 w-5 text-gray-600"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={1.5}
								stroke="currentColor"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75"
								/>
							</svg>
						</div>
						<div>
							<h2 className="font-semibold text-gray-900">E-mail</h2>
							<a
								href="mailto:info@ondernemenindekempen.nl"
								className="text-sm text-gray-600 hover:text-gray-900"
							>
								info@ondernemenindekempen.nl
							</a>
						</div>
					</div>
				</div>

				{/* Social */}
				<div className="rounded-lg border border-gray-200 bg-white p-6">
					<div className="flex items-center gap-3">
						<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100">
							<svg
								aria-hidden="true"
								className="h-5 w-5 text-gray-600"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={1.5}
								stroke="currentColor"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z"
								/>
							</svg>
						</div>
						<div>
							<h2 className="font-semibold text-gray-900">Facebook</h2>
							<a
								href="https://www.facebook.com/ondernemenindekempen/"
								target="_blank"
								rel="noopener noreferrer"
								className="text-sm text-gray-600 hover:text-gray-900"
							>
								@ondernemenindekempen
							</a>
						</div>
					</div>
				</div>
			</div>

			{/* FAQ section */}
			<div className="mt-12">
				<h2 className="text-xl font-semibold text-gray-900">Veelgestelde vragen</h2>
				<dl className="mt-6 space-y-6">
					<div>
						<dt className="font-medium text-gray-900">Hoe kan ik mijn bedrijf aanmelden?</dt>
						<dd className="mt-1 text-sm text-gray-600">
							Via onze{" "}
							<Link
								href="/aanmelden"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								aanmeldpagina
							</Link>{" "}
							kun je gratis je bedrijf registreren. Na controle wordt je profiel zichtbaar.
						</dd>
					</div>
					<div>
						<dt className="font-medium text-gray-900">Kost een vermelding op de site geld?</dt>
						<dd className="mt-1 text-sm text-gray-600">
							Nee, een vermelding is gratis. Er zijn geen verborgen kosten of premium opties.
						</dd>
					</div>
					<div>
						<dt className="font-medium text-gray-900">Ik wil mijn bedrijfsgegevens wijzigen</dt>
						<dd className="mt-1 text-sm text-gray-600">
							De snelste manier is om je{" "}
							<Link
								href="/profiel-claimen"
								className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
							>
								profiel in beheer te nemen
							</Link>
							. Daarmee krijg je direct toegang om je gegevens zelf te beheren. Je kunt ook een
							e-mail sturen naar info@ondernemenindekempen.nl met je bedrijfsnaam en de gewenste
							wijzigingen.
						</dd>
					</div>
					<div>
						<dt className="font-medium text-gray-900">
							Kan mijn gemeente of ondernemersvereniging samenwerken?
						</dt>
						<dd className="mt-1 text-sm text-gray-600">
							Zeker! We werken graag samen met lokale organisaties om het platform te versterken.
							Neem contact op om de mogelijkheden te bespreken.
						</dd>
					</div>
				</dl>

				<p className="mt-8 text-sm text-gray-600">
					Benieuwd wat er de afgelopen weken veranderd is op de site? Bekijk de{" "}
					<Link
						href="/ontwikkeling"
						className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						ontwikkelingsgeschiedenis
					</Link>
					.
				</p>
			</div>
		</div>
	);
}
