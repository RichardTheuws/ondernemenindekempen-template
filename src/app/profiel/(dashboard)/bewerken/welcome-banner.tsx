"use client";

import { useState } from "react";

export function WelcomeBanner() {
	const [dismissed, setDismissed] = useState(false);

	if (dismissed) return null;

	return (
		<div className="relative mb-8 rounded-xl border border-green-200 bg-green-50 px-5 py-4">
			<button
				type="button"
				onClick={() => setDismissed(true)}
				className="absolute top-3 right-3 text-green-400 hover:text-green-600"
				aria-label="Sluiten"
			>
				<svg
					aria-hidden="true"
					className="h-5 w-5"
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={2}
					stroke="currentColor"
				>
					<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
				</svg>
			</button>
			<h2 className="text-base font-semibold text-green-900">
				Welkom! Je profiel is succesvol in beheer genomen.
			</h2>
			<p className="mt-1 text-sm text-green-800">
				Je kunt nu je gegevens bijwerken, logo en foto&apos;s toevoegen, en nieuws publiceren. Lees
				onze{" "}
				<a
					href="/kennisbank/bedrijfsprofiel-optimaliseren"
					className="font-medium text-green-900 underline hover:text-green-700"
				>
					handleiding
				</a>{" "}
				voor tips.
			</p>
		</div>
	);
}
