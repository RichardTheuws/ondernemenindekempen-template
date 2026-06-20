import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Inschrijving bevestigen",
	robots: { index: false, follow: false },
};

type Status = "success" | "error" | "already" | "expired" | "rate_limit";

interface PageProps {
	searchParams: Promise<{ status?: string }>;
}

export default async function BevestigenPage({ searchParams }: PageProps) {
	const params = await searchParams;
	const status = (params.status ?? "error") as Status;

	return (
		<div className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6 lg:px-8">
			{status === "success" && (
				<>
					<svg
						aria-hidden="true"
						className="mx-auto h-12 w-12 text-[#0C7ABF]"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
					</svg>
					<h1 className="mt-4 text-xl font-bold text-gray-900">Inschrijving bevestigd</h1>
					<p className="mt-2 text-sm text-gray-600">
						Bedankt! Je ontvangt voortaan de nieuwsbrief van Ondernemen in de Kempen. Je kunt zich
						op elk moment weer afmelden via de link onderaan elke nieuwsbrief.
					</p>
					<Link
						href="/"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Terug naar de homepage
					</Link>
				</>
			)}

			{status === "already" && (
				<>
					<h1 className="text-xl font-bold text-gray-900">Al bevestigd of ongeldige link</h1>
					<p className="mt-2 text-sm text-gray-600">
						Deze bevestigingslink is niet (meer) geldig. Mogelijk heb je je inschrijving al
						bevestigd, of is de link al eens gebruikt.
					</p>
					<Link
						href="/nieuwsbrief"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Terug naar de nieuwsbriefpagina
					</Link>
				</>
			)}

			{status === "expired" && (
				<>
					<h1 className="text-xl font-bold text-gray-900">Link verlopen</h1>
					<p className="mt-2 text-sm text-gray-600">
						Deze bevestigingslink is verlopen (geldig voor 30 dagen). Je kunt zich opnieuw
						inschrijven om een nieuwe bevestigingsmail te ontvangen.
					</p>
					<Link
						href="/nieuwsbrief"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Opnieuw inschrijven
					</Link>
				</>
			)}

			{status === "rate_limit" && (
				<>
					<h1 className="text-xl font-bold text-gray-900">Te veel pogingen</h1>
					<p className="mt-2 text-sm text-gray-600">
						Je hebt te veel bevestigingspogingen gedaan. Probeer het over een uur opnieuw.
					</p>
					<Link
						href="/"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Terug naar de homepage
					</Link>
				</>
			)}

			{status === "error" && (
				<>
					<h1 className="text-xl font-bold text-gray-900">Er ging iets mis</h1>
					<p className="mt-2 text-sm text-gray-600">
						We konden je inschrijving niet bevestigen. Controleer of je de volledige link uit de
						e-mail heeft geopend, of neem contact op als het probleem aanhoudt.
					</p>
					<Link
						href="/contact"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Neem contact op
					</Link>
				</>
			)}
		</div>
	);
}
