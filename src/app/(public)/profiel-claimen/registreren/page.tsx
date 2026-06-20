import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import { RegisterForm } from "./register-form";

const description =
	"Maak een gratis account aan om je bedrijfsprofiel in beheer te nemen op Ondernemen in de Kempen.";

export const metadata: Metadata = {
	title: "Registreren",
	description,
	alternates: { canonical: "/profiel-claimen/registreren" },
	openGraph: {
		title: "Registreren — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/profiel-claimen/registreren`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-aanmelden.webp`,
				width: 1200,
				height: 630,
				alt: "Registreren bij Ondernemen in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Registreren — Ondernemen in de Kempen",
		description,
		images: [`${SITE_URL}/uploads/pages/og-aanmelden.webp`],
	},
};

export default async function RegistrerenPage({
	searchParams,
}: {
	searchParams: Promise<{ bedrijf?: string; vereniging?: string }>;
}) {
	const { bedrijf, vereniging } = await searchParams;
	return (
		<div className="mx-auto max-w-md px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-2xl font-bold tracking-tight text-gray-900">Account aanmaken</h1>
			<p className="mt-2 text-sm text-gray-600">
				Maak een gratis account aan om je profiel in beheer te nemen.
			</p>
			<RegisterForm bedrijf={bedrijf} vereniging={vereniging} />
		</div>
	);
}
