"use client";

import { useActionState } from "react";
import { registerAction } from "./actions";

export function RegisterForm({ bedrijf, vereniging }: { bedrijf?: string; vereniging?: string }) {
	const [state, formAction, isPending] = useActionState(registerAction, null);

	return (
		<form action={formAction} className="mt-8 space-y-4">
			{bedrijf && <input type="hidden" name="bedrijf" value={bedrijf} />}
			{vereniging && <input type="hidden" name="vereniging" value={vereniging} />}
			{state?.error && (
				<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>
			)}

			<div>
				<label htmlFor="name" className="block text-sm font-medium text-gray-700">
					Naam <span className="text-red-500">*</span>
				</label>
				<input
					id="name"
					name="name"
					type="text"
					required
					autoComplete="name"
					placeholder="Je volledige naam"
					className={`mt-1 block w-full rounded-md border ${state?.fieldErrors?.name ? "border-red-300" : "border-gray-300"} px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500`}
				/>
				{state?.fieldErrors?.name && (
					<p className="mt-1 text-xs text-red-600">{state.fieldErrors.name}</p>
				)}
			</div>

			<div>
				<label htmlFor="email" className="block text-sm font-medium text-gray-700">
					E-mailadres <span className="text-red-500">*</span>
				</label>
				<input
					id="email"
					name="email"
					type="email"
					required
					autoComplete="email"
					placeholder="je@email.nl"
					className={`mt-1 block w-full rounded-md border ${state?.fieldErrors?.email ? "border-red-300" : "border-gray-300"} px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500`}
				/>
				<p className="mt-1 text-xs text-gray-500">
					Voor wachtwoord herstel en notificaties over je claims.
				</p>
				{state?.fieldErrors?.email && (
					<p className="mt-1 text-xs text-red-600">{state.fieldErrors.email}</p>
				)}
			</div>

			<div>
				<label htmlFor="phone" className="block text-sm font-medium text-gray-700">
					Telefoonnummer <span className="text-red-500">*</span>
				</label>
				<input
					id="phone"
					name="phone"
					type="tel"
					required
					autoComplete="tel"
					placeholder="06 12345678"
					className={`mt-1 block w-full rounded-md border ${state?.fieldErrors?.phone ? "border-red-300" : "border-gray-300"} px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500`}
				/>
				<p className="mt-1 text-xs text-gray-500">
					Nederlands of Belgisch mobiel nummer. Dit wordt je inlognaam.
				</p>
				{state?.fieldErrors?.phone && (
					<p className="mt-1 text-xs text-red-600">{state.fieldErrors.phone}</p>
				)}
			</div>

			<div>
				<label htmlFor="password" className="block text-sm font-medium text-gray-700">
					Wachtwoord <span className="text-red-500">*</span>
				</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					autoComplete="new-password"
					placeholder="Minimaal 8 karakters"
					className={`mt-1 block w-full rounded-md border ${state?.fieldErrors?.password ? "border-red-300" : "border-gray-300"} px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500`}
				/>
				{state?.fieldErrors?.password && (
					<p className="mt-1 text-xs text-red-600">{state.fieldErrors.password}</p>
				)}
			</div>

			<div>
				<label htmlFor="passwordConfirm" className="block text-sm font-medium text-gray-700">
					Wachtwoord bevestigen <span className="text-red-500">*</span>
				</label>
				<input
					id="passwordConfirm"
					name="passwordConfirm"
					type="password"
					required
					autoComplete="new-password"
					placeholder="Herhaal je wachtwoord"
					className={`mt-1 block w-full rounded-md border ${state?.fieldErrors?.passwordConfirm ? "border-red-300" : "border-gray-300"} px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500`}
				/>
				{state?.fieldErrors?.passwordConfirm && (
					<p className="mt-1 text-xs text-red-600">{state.fieldErrors.passwordConfirm}</p>
				)}
			</div>

			{/* Honeypot */}
			<div className="hidden" aria-hidden="true">
				<input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
			</div>

			{/* Toestemming (AVG art. 7 lid 1) */}
			<div className="pt-2">
				<label
					htmlFor="consent"
					className={`flex items-start gap-3 text-sm ${state?.fieldErrors?.consent ? "text-red-700" : "text-gray-700"}`}
				>
					<input
						id="consent"
						name="consent"
						type="checkbox"
						required
						className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300 text-gray-900 focus:ring-gray-400"
					/>
					<span>
						Ik ga akkoord met het{" "}
						<a
							href="/privacy"
							target="_blank"
							rel="noopener noreferrer"
							className="underline underline-offset-2 hover:text-gray-900"
						>
							privacybeleid
						</a>{" "}
						en de{" "}
						<a
							href="/voorwaarden"
							target="_blank"
							rel="noopener noreferrer"
							className="underline underline-offset-2 hover:text-gray-900"
						>
							gebruiksvoorwaarden
						</a>
						. <span className="text-red-500">*</span>
					</span>
				</label>
				{state?.fieldErrors?.consent && (
					<p className="mt-2 text-xs text-red-600">{state.fieldErrors.consent}</p>
				)}
			</div>

			<div className="pt-2">
				<button
					type="submit"
					disabled={isPending}
					className="min-h-[44px] w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
				>
					{isPending ? "Bezig met registreren..." : "Account aanmaken"}
				</button>
			</div>

			<p className="text-center text-sm text-gray-500">
				Al een account?{" "}
				<a
					href={
						bedrijf ? `/profiel/login?bedrijf=${encodeURIComponent(bedrijf)}` : "/profiel/login"
					}
					className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					Inloggen
				</a>
			</p>
		</form>
	);
}
