"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { loginAction } from "./actions";

export function LoginForm() {
	const [state, formAction, isPending] = useActionState(loginAction, null);
	const searchParams = useSearchParams();
	const resetSuccess = searchParams.get("reset") === "success";

	return (
		<form action={formAction} className="space-y-4">
			{resetSuccess && (
				<div className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
					Je wachtwoord is gewijzigd. Je kunt nu inloggen met je nieuwe wachtwoord.
				</div>
			)}
			{state?.error && (
				<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>
			)}

			<div>
				<label htmlFor="username" className="block text-sm font-medium text-gray-700">
					Gebruikersnaam
				</label>
				<input
					id="username"
					name="username"
					type="text"
					required
					autoComplete="username"
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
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

			<button
				type="submit"
				disabled={isPending}
				className="min-h-[44px] w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
			>
				{isPending ? "Bezig..." : "Inloggen"}
			</button>

			<p className="text-center text-sm text-gray-500">
				<a
					href="/admin/wachtwoord-vergeten"
					className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
				>
					Wachtwoord vergeten?
				</a>
			</p>
		</form>
	);
}
