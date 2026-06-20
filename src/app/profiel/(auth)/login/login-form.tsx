"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { profileLoginAction } from "./actions";

export function ProfileLoginForm({
	bedrijf,
	vereniging,
}: { bedrijf?: string; vereniging?: string }) {
	const [state, formAction, isPending] = useActionState(profileLoginAction, null);
	const searchParams = useSearchParams();
	const resetSuccess = searchParams.get("reset") === "success";

	return (
		<form action={formAction} className="space-y-4">
			{bedrijf && <input type="hidden" name="bedrijf" value={bedrijf} />}
			{vereniging && <input type="hidden" name="vereniging" value={vereniging} />}
			{resetSuccess && (
				<div className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
					Wachtwoord succesvol gewijzigd. Je kunt nu inloggen met je nieuwe wachtwoord.
				</div>
			)}
			{state?.error && (
				<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>
			)}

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

			<div>
				<label htmlFor="password" className="block text-sm font-medium text-gray-700">
					Wachtwoord
				</label>
				<input
					id="password"
					name="password"
					type="password"
					required
					autoComplete="current-password"
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
			</div>

			<div className="flex justify-end">
				<a
					href="/profiel/wachtwoord-vergeten"
					className="text-sm text-gray-500 hover:text-gray-700"
				>
					Wachtwoord vergeten?
				</a>
			</div>

			<button
				type="submit"
				disabled={isPending}
				className="min-h-[44px] w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
			>
				{isPending ? "Bezig..." : "Inloggen"}
			</button>

			<p className="text-center text-sm text-gray-500">
				Nog geen account?{" "}
				<a
					href={
						bedrijf
							? `/profiel-claimen/registreren?bedrijf=${encodeURIComponent(bedrijf)}`
							: vereniging
								? `/profiel-claimen/registreren?vereniging=${encodeURIComponent(vereniging)}`
								: "/profiel-claimen/registreren"
					}
					className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					Registreer hier
				</a>
			</p>
		</form>
	);
}
