import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Voor ondernemers",
	description:
		"Gratis profiel voor ondernemers, verenigingen en gemeenten in de Kempen. Beheer je gegevens, deel nieuws en vergroot je zichtbaarheid.",
	alternates: { canonical: "/voor-ondernemers" },
	openGraph: {
		title: "Voor ondernemers — Ondernemen in de Kempen",
		description:
			"Gratis profiel voor ondernemers, verenigingen en gemeenten in de Kempen. Beheer je gegevens, deel nieuws en vergroot je zichtbaarheid.",
		url: `${SITE_URL}/voor-ondernemers`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-voor-ondernemers.webp`,
				width: 1200,
				height: 630,
				alt: "Gratis profiel voor ondernemers in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Voor ondernemers — Ondernemen in de Kempen",
		description:
			"Gratis profiel voor ondernemers, verenigingen en gemeenten in de Kempen. Beheer je gegevens, deel nieuws en vergroot je zichtbaarheid.",
		images: [`${SITE_URL}/uploads/pages/og-voor-ondernemers.webp`],
	},
};

function CheckIcon() {
	return (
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
	);
}

export default async function VoorOndernemersPage() {
	await trackPageView("/voor-ondernemers");
	return (
		<div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Hero */}
			<div className="text-center">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
					Gratis profiel voor ondernemers in de Kempen
				</h1>
				<p className="mt-4 text-lg text-gray-600">
					Ondernemen in de Kempen biedt iedere ondernemer, vereniging en gemeente een gratis plek om
					zichzelf te presenteren. Geen verborgen kosten, geen kleine lettertjes.
				</p>
			</div>

			{/* Sections */}
			<div className="mt-12 space-y-10">
				{/* Voor Bedrijven */}
				<section className="rounded-lg border border-gray-200 bg-white p-6">
					<div className="flex items-start gap-4">
						<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100">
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
									d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z"
								/>
							</svg>
						</div>
						<div>
							<h2 className="text-xl font-semibold text-gray-900">Voor bedrijven</h2>
							<p className="mt-1 text-sm text-gray-600">
								Vergroot je online zichtbaarheid en word beter gevonden door klanten in de regio.
							</p>
						</div>
					</div>
					<ul className="mt-4 space-y-2 pl-14">
						{[
							"Beheer je bedrijfsprofiel met beschrijving, logo en contactgegevens",
							"Verbeter je vindbaarheid in zoekmachines met een extra vermelding",
							"Directe link naar je eigen website voor meer bezoekers",
							"Je bedrijf op de kaart in de interactieve Kempen-kaart",
							"Zichtbaar in categorie- en locatieoverzichten",
						].map((item) => (
							<li key={item} className="flex items-start gap-2 text-sm text-gray-700">
								<CheckIcon />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</section>

				{/* Voor Ondernemersverenigingen */}
				<section className="rounded-lg border border-gray-200 bg-white p-6">
					<div className="flex items-start gap-4">
						<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100">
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
							<h2 className="text-xl font-semibold text-gray-900">Voor ondernemersverenigingen</h2>
							<p className="mt-1 text-sm text-gray-600">
								Presenteer je vereniging en bereik ondernemers in de Kempen.
							</p>
						</div>
					</div>
					<ul className="mt-4 space-y-2 pl-14">
						{[
							"Vergroot de zichtbaarheid van je vereniging in de regio",
							"Toon contactgegevens en beschrijving op een eigen pagina",
							"Word gevonden door ondernemers die een netwerk zoeken",
							"Gratis vermelding naast lokale en regionale verenigingen",
						].map((item) => (
							<li key={item} className="flex items-start gap-2 text-sm text-gray-700">
								<CheckIcon />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</section>

				{/* Voor Gemeenten */}
				<section className="rounded-lg border border-gray-200 bg-white p-6">
					<div className="flex items-start gap-4">
						<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100">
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
									d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z"
								/>
							</svg>
						</div>
						<div>
							<h2 className="text-xl font-semibold text-gray-900">Voor gemeenten</h2>
							<p className="mt-1 text-sm text-gray-600">
								Presenteer je gemeente en laat zien wat de Kempen te bieden heeft.
							</p>
						</div>
					</div>
					<ul className="mt-4 space-y-2 pl-14">
						{[
							"Presenteer je gemeente met beschrijving en kernen",
							"Toon het lokale ondernemersklimaat aan inwoners en investeerders",
							"Overzicht van bedrijven per gemeente en kern",
							"Gratis vermelding in het gemeenteoverzicht van de Kempen",
						].map((item) => (
							<li key={item} className="flex items-start gap-2 text-sm text-gray-700">
								<CheckIcon />
								<span>{item}</span>
							</li>
						))}
					</ul>
				</section>
			</div>

			{/* CTA */}
			<div className="mt-12 text-center">
				<Link
					href="/profiel-claimen"
					className="inline-block rounded-md bg-gray-900 px-8 py-3 text-sm font-medium text-white hover:bg-gray-800"
				>
					Neem je profiel in beheer
				</Link>
				<p className="mt-3 text-xs text-gray-400">
					Staat je bedrijf nog niet in de gids?{" "}
					<Link
						href="/aanmelden"
						className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Meld je gratis aan
					</Link>
					.
				</p>
			</div>
		</div>
	);
}
