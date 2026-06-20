"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function AfmeldenContent() {
	const searchParams = useSearchParams();
	const token = searchParams.get("token");
	const [status, setStatus] = useState<"loading" | "success" | "error" | "missing">(
		token ? "loading" : "missing",
	);

	useEffect(() => {
		if (!token) return;

		fetch("/api/nieuwsbrief/afmelden", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ token }),
		})
			.then((res) => {
				if (res.ok) {
					setStatus("success");
				} else {
					setStatus("error");
				}
			})
			.catch(() => {
				setStatus("error");
			});
	}, [token]);

	return (
		<div className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6 lg:px-8">
			{status === "loading" && <p className="text-sm text-gray-500">Bezig met afmelden...</p>}

			{status === "success" && (
				<>
					<svg
						aria-hidden="true"
						className="mx-auto h-12 w-12 text-gray-400"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
					</svg>
					<h1 className="mt-4 text-xl font-bold text-gray-900">Afgemeld</h1>
					<p className="mt-2 text-sm text-gray-600">
						Je bent succesvol afgemeld van de nieuwsbrief. Je ontvangt geen berichten meer.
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
						We konden je niet afmelden. Mogelijk is de link verlopen of ongeldig.
					</p>
					<Link
						href="/contact"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Neem contact op
					</Link>
				</>
			)}

			{status === "missing" && (
				<>
					<h1 className="text-xl font-bold text-gray-900">Ongeldige link</h1>
					<p className="mt-2 text-sm text-gray-600">
						Gebruik de afmeldlink uit de nieuwsbrief om je af te melden.
					</p>
					<Link
						href="/"
						className="mt-6 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Terug naar de homepage
					</Link>
				</>
			)}
		</div>
	);
}

export default function AfmeldenPage() {
	return (
		<Suspense
			fallback={
				<div className="mx-auto max-w-lg px-4 py-16 text-center">
					<p className="text-sm text-gray-500">Laden...</p>
				</div>
			}
		>
			<AfmeldenContent />
		</Suspense>
	);
}
