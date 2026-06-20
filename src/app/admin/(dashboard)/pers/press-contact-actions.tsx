"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface Contact {
	id: number;
	organization: string;
	contact_name: string | null;
	type: string;
	email: string | null;
	phone: string | null;
	website: string | null;
	coverage_area: string | null;
	tier: number;
	notes: string | null;
	status: string;
}

export function PressContactActions({ contact }: { contact: Contact }) {
	const router = useRouter();
	const [editing, setEditing] = useState(false);
	const [loading, setLoading] = useState(false);

	async function handleDelete() {
		if (!confirm(`"${contact.organization}" verwijderen?`)) return;
		setLoading(true);
		const fd = new FormData();
		fd.set("id", String(contact.id));
		await fetch("/api/admin/pers/contact/delete", { method: "POST", body: fd });
		router.refresh();
	}

	async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setLoading(true);
		const fd = new FormData(e.currentTarget);
		fd.set("id", String(contact.id));
		await fetch("/api/admin/pers/contact/update", { method: "POST", body: fd });
		setEditing(false);
		setLoading(false);
		router.refresh();
	}

	if (editing) {
		return (
			<form onSubmit={handleUpdate} className="mt-2 w-full border-t border-gray-100 pt-2">
				<div className="grid gap-3 sm:grid-cols-2">
					<input
						name="organization"
						defaultValue={contact.organization}
						required
						className="rounded border border-gray-300 px-2 py-1 text-xs"
						placeholder="Organisatie"
					/>
					<input
						name="contact_name"
						defaultValue={contact.contact_name ?? ""}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
						placeholder="Contactpersoon"
					/>
					<select
						name="type"
						defaultValue={contact.type}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
					>
						<option value="dagblad">Dagblad</option>
						<option value="weekblad">Weekblad</option>
						<option value="omroep">Omroep</option>
						<option value="online">Online</option>
						<option value="magazine">Magazine</option>
						<option value="organisatie">Organisatie</option>
						<option value="gemeente">Gemeente</option>
					</select>
					<select
						name="tier"
						defaultValue={String(contact.tier)}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
					>
						<option value="1">Tier 1</option>
						<option value="2">Tier 2</option>
						<option value="3">Tier 3</option>
					</select>
					<input
						name="email"
						type="email"
						defaultValue={contact.email ?? ""}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
						placeholder="E-mail"
					/>
					<input
						name="phone"
						defaultValue={contact.phone ?? ""}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
						placeholder="Telefoon"
					/>
					<input
						name="website"
						type="url"
						defaultValue={contact.website ?? ""}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
						placeholder="Website"
					/>
					<input
						name="coverage_area"
						defaultValue={contact.coverage_area ?? ""}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
						placeholder="Dekkingsgebied"
					/>
					<select
						name="status"
						defaultValue={contact.status}
						className="rounded border border-gray-300 px-2 py-1 text-xs"
					>
						<option value="active">Actief</option>
						<option value="inactive">Inactief</option>
						<option value="bounced">Bounced</option>
					</select>
					<textarea
						name="notes"
						defaultValue={contact.notes ?? ""}
						rows={2}
						className="rounded border border-gray-300 px-2 py-1 text-xs sm:col-span-2"
						placeholder="Notities"
					/>
				</div>
				<div className="mt-2 flex gap-2">
					<button
						type="submit"
						disabled={loading}
						className="rounded bg-gray-900 px-3 py-1 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						Opslaan
					</button>
					<button
						type="button"
						onClick={() => setEditing(false)}
						className="rounded border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50"
					>
						Annuleren
					</button>
				</div>
			</form>
		);
	}

	return (
		<div className="flex shrink-0 gap-1">
			<button
				type="button"
				onClick={() => setEditing(true)}
				className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700"
			>
				Bewerk
			</button>
			<button
				type="button"
				onClick={handleDelete}
				disabled={loading}
				className="rounded px-2 py-1 text-xs text-red-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
			>
				Verwijder
			</button>
		</div>
	);
}
