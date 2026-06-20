import WaaromGratisNoot from "@/components/waarom-gratis-noot";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Neem je profiel in beheer",
	description:
		"Neem je bedrijfsprofiel in beheer op Ondernemen in de Kempen. Werk je gegevens bij, publiceer nieuws en vergroot je zichtbaarheid.",
	alternates: { canonical: "/profiel-claimen" },
	openGraph: {
		title: "Neem je profiel in beheer — Ondernemen in de Kempen",
		description:
			"Neem je bedrijfsprofiel in beheer, ontvang een verificatiebadge en werk je gegevens bij. Gratis, zonder advertenties.",
		url: `${SITE_URL}/profiel-claimen`,
		type: "website",
		images: [
			{
				url: `${SITE_URL}/uploads/facebook/post-1.webp`,
				width: 1080,
				height: 1080,
				alt: "Ondernemer neemt zijn bedrijfsprofiel in beheer",
			},
		],
	},
};

export default async function ProfielClaimenPage({
	searchParams,
}: {
	searchParams: Promise<{ bedrijf?: string; vereniging?: string }>;
}) {
	await trackPageView("/profiel-claimen");
	const { bedrijf, vereniging } = await searchParams;
	const prefillParam = bedrijf
		? `?bedrijf=${encodeURIComponent(bedrijf)}`
		: vereniging
			? `?vereniging=${encodeURIComponent(vereniging)}`
			: "";
	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Hero */}
			<div className="text-center">
				<svg
					aria-hidden="true"
					className="mx-auto h-12 w-12 text-gray-400"
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
					/>
				</svg>
				<h1 className="mt-4 text-3xl font-bold tracking-tight text-gray-900">
					Neem je profiel in beheer
				</h1>
				<p className="mt-4 text-lg text-gray-600">
					Staat je bedrijf, vereniging of gemeente al in onze gids? Neem je profiel in beheer en
					werk je gegevens bij.
				</p>
				<WaaromGratisNoot className="mt-4" />
			</div>

			{/* Benefits */}
			<div className="mt-12 rounded-lg border border-gray-200 bg-gray-50 p-6">
				<h2 className="text-lg font-semibold text-gray-900">Wat kun je na het in beheer nemen?</h2>
				<ul className="mt-4 space-y-3">
					{[
						"Je bedrijfsgegevens up-to-date houden",
						"Je beschrijving en logo aanpassen",
						"Openingstijden en contactgegevens beheren",
						"Je online zichtbaarheid vergroten",
					].map((item) => (
						<li key={item} className="flex items-start gap-3">
							<svg
								aria-hidden="true"
								className="mt-0.5 h-5 w-5 shrink-0 text-gray-400"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={1.5}
								stroke="currentColor"
							>
								<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
							</svg>
							<span className="text-sm text-gray-700">{item}</span>
						</li>
					))}
				</ul>
			</div>

			{/* Hoe werkt het */}
			<div className="mt-8">
				<h2 className="text-lg font-semibold text-gray-900">Hoe werkt het?</h2>
				<ol className="mt-4 space-y-4">
					{[
						{ step: "1", text: "Maak een gratis account aan met je telefoonnummer" },
						{ step: "2", text: "Zoek je bedrijf, vereniging of gemeente in de gids" },
						{ step: "3", text: "Dien een aanvraag in — wij controleren deze" },
						{ step: "4", text: "Na goedkeuring kun je direct je profiel beheren" },
					].map((item) => (
						<li key={item.step} className="flex items-start gap-3">
							<span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-900 text-xs font-medium text-white">
								{item.step}
							</span>
							<span className="text-sm text-gray-700">{item.text}</span>
						</li>
					))}
				</ol>
			</div>

			{/* CTAs */}
			<div className="mt-10 flex flex-col items-center gap-4 border-t border-gray-200 pt-8 sm:flex-row sm:justify-center">
				<Link
					href={`/profiel-claimen/registreren${prefillParam}`}
					className="w-full rounded-md bg-gray-900 px-6 py-3 text-center text-sm font-medium text-white hover:bg-gray-800 sm:w-auto"
				>
					Account aanmaken
				</Link>
				<Link
					href={`/profiel/login${prefillParam}`}
					className="w-full rounded-md border border-gray-300 bg-white px-6 py-3 text-center text-sm font-medium text-gray-700 hover:bg-gray-50 sm:w-auto"
				>
					Al een account? Inloggen
				</Link>
			</div>

			<p className="mt-6 text-center text-xs text-gray-400">
				Deelname is gratis, zonder advertenties. Geen verborgen kosten.
			</p>
		</div>
	);
}
