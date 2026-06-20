"use client";

import { useActionState } from "react";
import { changePasswordAction } from "./actions";

export function PasswordForm() {
	const [state, formAction, isPending] = useActionState(changePasswordAction, null);

	return (
		<form action={formAction} className="space-y-4">
			{state?.error && (
				<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>
			)}
			{state?.success && (
				<div className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">
					Wachtwoord succesvol gewijzigd
				</div>
			)}

			<div>
				<label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700">
					Huidig wachtwoord
				</label>
				<input
					id="currentPassword"
					name="currentPassword"
					type="password"
					required
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500 sm:max-w-md"
				/>
			</div>

			<div>
				<label htmlFor="newPassword" className="block text-sm font-medium text-gray-700">
					Nieuw wachtwoord
				</label>
				<input
					id="newPassword"
					name="newPassword"
					type="password"
					required
					minLength={8}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500 sm:max-w-md"
				/>
				<p className="mt-1 text-xs text-gray-500">Minimaal 8 tekens</p>
			</div>

			<div>
				<label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
					Bevestig nieuw wachtwoord
				</label>
				<input
					id="confirmPassword"
					name="confirmPassword"
					type="password"
					required
					minLength={8}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500 sm:max-w-md"
				/>
			</div>

			<button
				type="submit"
				disabled={isPending}
				className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
			>
				{isPending ? "Wijzigen..." : "Wachtwoord wijzigen"}
			</button>
		</form>
	);
}
