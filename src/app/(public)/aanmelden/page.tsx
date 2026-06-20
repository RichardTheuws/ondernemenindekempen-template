import AanmeldenForm from "@/components/aanmelden-form";
import WaaromGratisNoot from "@/components/waarom-gratis-noot";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Gratis aanmelden",
	description: "Meld je bedrijf gratis aan bij Ondernemen in de Kempen.",
	alternates: { canonical: "/aanmelden" },
	openGraph: {
		title: "Gratis aanmelden — Ondernemen in de Kempen",
		description: "Meld je bedrijf gratis aan bij Ondernemen in de Kempen.",
		url: `${SITE_URL}/aanmelden`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-aanmelden.webp`,
				width: 1200,
				height: 630,
				alt: "Meld je bedrijf gratis aan in de Kempische bedrijvengids",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Gratis aanmelden — Ondernemen in de Kempen",
		description: "Meld je bedrijf gratis aan bij Ondernemen in de Kempen.",
		images: [`${SITE_URL}/uploads/pages/og-aanmelden.webp`],
	},
};

export default async function AanmeldenPage() {
	await trackPageView("/aanmelden");
	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">Nieuw bedrijf toevoegen</h1>
			<p className="mt-4 text-gray-600">
				Meld je bedrijf gratis aan in de Kempische bedrijvengids. Na controle wordt je profiel
				zichtbaar op de site.
			</p>
			<p className="mt-3 text-sm text-gray-600">
				Staat je bedrijf al in de gids?{" "}
				<a
					href="/profiel-claimen"
					className="font-medium text-[#0C7ABF] underline underline-offset-2 hover:text-[#0A6BA8]"
				>
					Neem je bestaande profiel dan over via Profiel claimen
				</a>{" "}
				— zo voorkom je een dubbele vermelding.
			</p>

			<div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4">
				<p className="text-sm text-gray-600">
					<span className="font-medium text-gray-900">Je voordelen:</span> vermeld zijn in een
					gratis regionale bedrijvengids, met een eigen bedrijfsprofiel en een directe link naar je
					website.
				</p>
			</div>

			<WaaromGratisNoot className="mt-3" />

			<AanmeldenForm />
		</div>
	);
}
