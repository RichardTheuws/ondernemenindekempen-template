"use client";

import { useActionState } from "react";
import { updatePersonalInfo } from "./actions";

interface Props {
	name: string;
	email: string;
	phone: string;
}

export function PersonalInfoForm({ name, email, phone }: Props) {
	const [state, formAction, pending] = useActionState(updatePersonalInfo, {
		success: false,
		error: null,
	});

	return (
		<div>
			<h2 className="text-lg font-semibold text-gray-900">Persoonlijke gegevens</h2>

			{state.success && (
				<div className="mt-4 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
					Gegevens succesvol bijgewerkt.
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
					<label htmlFor="name" className="block text-sm font-medium text-gray-700">
						Naam
					</label>
					<input
						id="name"
						name="name"
						type="text"
						required
						defaultValue={name}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div>
					<label htmlFor="email" className="block text-sm font-medium text-gray-700">
						E-mailadres (optioneel)
					</label>
					<input
						id="email"
						name="email"
						type="email"
						defaultValue={email}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div>
					<label htmlFor="phone" className="block text-sm font-medium text-gray-700">
						Telefoonnummer
					</label>
					<input
						id="phone"
						name="phone"
						type="tel"
						required
						defaultValue={phone}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div className="flex justify-end border-t border-gray-100 pt-4">
					<button
						type="submit"
						disabled={pending}
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{pending ? "Opslaan..." : "Opslaan"}
					</button>
				</div>
			</form>
		</div>
	);
}
