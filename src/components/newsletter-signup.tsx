"use client";

import { useState } from "react";

interface NewsletterSignupProps {
	compact?: boolean;
	className?: string;
}

export default function NewsletterSignup({
	compact = false,
	className = "",
}: NewsletterSignupProps) {
	const [email, setEmail] = useState("");
	const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
	const [message, setMessage] = useState("");

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setStatus("loading");

		try {
			const res = await fetch("/api/nieuwsbrief", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email }),
			});

			const data = await res.json();

			if (res.ok) {
				setStatus("success");
				setMessage(
					"Bijna klaar! We hebben je een bevestigingsmail gestuurd. Klik op de knop in de e-mail om je inschrijving af te ronden.",
				);
				setEmail("");
			} else {
				setStatus("error");
				setMessage(data.error ?? "Er ging iets mis. Probeer het opnieuw.");
			}
		} catch {
			setStatus("error");
			setMessage("Er ging iets mis. Probeer het opnieuw.");
		}
	}

	if (status === "success") {
		return (
			<div className={`rounded-lg border border-gray-200 bg-white p-4 text-center ${className}`}>
				<svg
					aria-hidden="true"
					className="mx-auto h-8 w-8 text-gray-600"
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
				>
					<path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
				</svg>
				<p className="mt-2 text-sm font-medium text-gray-900">{message}</p>
			</div>
		);
	}

	if (compact) {
		return (
			<form onSubmit={handleSubmit} className={className}>
				<div className="flex flex-col gap-2 sm:flex-row">
					<label htmlFor="newsletter-email-compact" className="sr-only">
						E-mailadres
					</label>
					<input
						id="newsletter-email-compact"
						type="email"
						required
						value={email}
						onChange={(e) => setEmail(e.target.value)}
						placeholder="je@email.nl"
						className="min-h-[44px] min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
					/>
					<button
						type="submit"
						disabled={status === "loading"}
						className="min-h-[44px] w-full shrink-0 rounded-md bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A6BA8] disabled:opacity-50 sm:w-auto"
					>
						{status === "loading" ? "..." : "Aanmelden"}
					</button>
				</div>
				{status === "error" && <p className="mt-1 text-xs text-red-600">{message}</p>}
			</form>
		);
	}

	return (
		<form
			onSubmit={handleSubmit}
			className={`rounded-lg border border-gray-200 bg-white p-6 ${className}`}
		>
			<h3 className="text-sm font-semibold text-gray-900">Nieuwsbrief</h3>
			<p className="mt-1 text-xs text-gray-500">
				Ontvang maandelijks tips en nieuws voor ondernemers in de Kempen.
			</p>
			<div className="mt-3 flex flex-col gap-2 sm:flex-row">
				<label htmlFor="newsletter-email" className="sr-only">
					E-mailadres
				</label>
				<input
					id="newsletter-email"
					type="email"
					required
					value={email}
					onChange={(e) => setEmail(e.target.value)}
					placeholder="je@email.nl"
					className="min-h-[44px] min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
				/>
				<button
					type="submit"
					disabled={status === "loading"}
					className="min-h-[44px] w-full shrink-0 rounded-md bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A6BA8] disabled:opacity-50 sm:w-auto"
				>
					{status === "loading" ? "..." : "Aanmelden"}
				</button>
			</div>
			{status === "error" && <p className="mt-2 text-xs text-red-600">{message}</p>}
		</form>
	);
}
