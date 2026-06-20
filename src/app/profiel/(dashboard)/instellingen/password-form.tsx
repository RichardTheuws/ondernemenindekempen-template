"use client";

import { useActionState } from "react";
import { changePassword } from "./actions";

export function PasswordForm() {
	const [state, formAction, pending] = useActionState(changePassword, {
		success: false,
		error: null,
	});

	return (
		<div>
			<h2 className="text-lg font-semibold text-gray-900">Wachtwoord wijzigen</h2>

			{state.success && (
				<div className="mt-4 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
					Wachtwoord succesvol gewijzigd.
				</div>
			)}

			{state.error && (
				<div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
					{state.error}
				</div>
			)}

			<form
				action={formAction}
				className="mt-4 space-y-4 rounded-lg border border-gray-200 bg-white p-6"
			>
				<div>
					<label htmlFor="currentPassword" className="block text-sm font-medium text-gray-700">
						Huidig wachtwoord
					</label>
					<input
						id="currentPassword"
						name="currentPassword"
						type="password"
						required
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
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
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
					<p className="mt-1 text-xs text-gray-400">Minimaal 8 tekens.</p>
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
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div className="flex justify-end border-t border-gray-100 pt-4">
					<button
						type="submit"
						disabled={pending}
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{pending ? "Wijzigen..." : "Wachtwoord wijzigen"}
					</button>
				</div>
			</form>
		</div>
	);
}
