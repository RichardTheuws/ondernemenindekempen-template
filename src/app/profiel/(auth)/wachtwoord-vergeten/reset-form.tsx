"use client";

import { useActionState, useState } from "react";
import { requestResetCode, resetPassword } from "./actions";

export function ResetForm() {
	const [step, setStep] = useState<"request" | "verify">("request");
	const [phone, setPhone] = useState("");
	const [displayIdentifier, setDisplayIdentifier] = useState("");

	const [requestState, requestAction, isRequesting] = useActionState(
		async (_prev: unknown, formData: FormData) => {
			const result = await requestResetCode(null, formData);
			if (result?.success && result.phone) {
				setPhone(result.phone);
				setDisplayIdentifier(result.displayIdentifier ?? result.phone);
				setStep("verify");
			}
			return result;
		},
		null,
	);

	const [resetState, resetAction, isResetting] = useActionState(resetPassword, null);

	if (step === "verify") {
		return (
			<form action={resetAction} className="space-y-4">
				{resetState?.error && (
					<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
						{resetState.error}
					</div>
				)}
				<div className="space-y-2 rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
					<p>
						Als <strong className="break-all font-semibold">{displayIdentifier}</strong> bij ons
						bekend is, ontvang je binnen enkele minuten een 6-cijferige code. De code is 15 minuten
						geldig.
					</p>
					<p className="text-xs text-green-700">
						Geen mail ontvangen? Controleer je spam-map, of gebruik hetzelfde e-mailadres waarmee je
						je profiel heeft geclaimd.
					</p>
				</div>
				<input type="hidden" name="phone" value={phone} />
				<div>
					<label htmlFor="code" className="block text-sm font-medium text-gray-700">
						Verificatiecode
					</label>
					<input
						id="code"
						name="code"
						type="text"
						inputMode="numeric"
						pattern="[0-9]{6}"
						maxLength={6}
						required
						autoComplete="one-time-code"
						placeholder="123456"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-center text-lg tracking-widest placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</div>
				<div>
					<label htmlFor="password" className="block text-sm font-medium text-gray-700">
						Nieuw wachtwoord
					</label>
					<input
						id="password"
						name="password"
						type="password"
						required
						minLength={8}
						autoComplete="new-password"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</div>
				<div>
					<label htmlFor="passwordConfirm" className="block text-sm font-medium text-gray-700">
						Wachtwoord bevestigen
					</label>
					<input
						id="passwordConfirm"
						name="passwordConfirm"
						type="password"
						required
						minLength={8}
						autoComplete="new-password"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</div>
				<button
					type="submit"
					disabled={isResetting}
					className="w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
				>
					{isResetting ? "Bezig..." : "Wachtwoord wijzigen"}
				</button>
				<button
					type="button"
					onClick={() => setStep("request")}
					className="w-full text-center text-sm text-gray-500 hover:text-gray-700"
				>
					Verkeerd adres ingevuld? Opnieuw proberen
				</button>
			</form>
		);
	}

	return (
		<form action={requestAction} className="space-y-4">
			{requestState?.error && (
				<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
					{requestState.error}
				</div>
			)}
			<p className="text-sm text-gray-600">
				Voer je e-mailadres of telefoonnummer in. Je ontvangt een verificatiecode per e-mail om je
				wachtwoord te herstellen.
			</p>
			<div>
				<label htmlFor="phone" className="block text-sm font-medium text-gray-700">
					E-mailadres of telefoonnummer
				</label>
				<input
					id="phone"
					name="phone"
					type="text"
					required
					autoComplete="username"
					placeholder="naam@voorbeeld.nl of 06 12345678"
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
			</div>
			<button
				type="submit"
				disabled={isRequesting}
				className="w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
			>
				{isRequesting ? "Bezig..." : "Code versturen per e-mail"}
			</button>
			<p className="text-center text-sm text-gray-500">
				<a
					href="/profiel/login"
					className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					Terug naar inloggen
				</a>
			</p>
		</form>
	);
}
