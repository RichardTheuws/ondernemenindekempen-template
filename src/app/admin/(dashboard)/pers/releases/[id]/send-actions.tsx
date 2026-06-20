"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const STATUS_OPTIONS = [
	{ value: "sent", label: "Verstuurd" },
	{ value: "opened", label: "Geopend" },
	{ value: "responded", label: "Gereageerd" },
	{ value: "published", label: "Gepubliceerd" },
	{ value: "bounced", label: "Bounced" },
];

export function SendActions({
	sendId,
	currentStatus,
}: {
	sendId: number;
	currentStatus: string;
}) {
	const router = useRouter();
	const [editing, setEditing] = useState(false);
	const [loading, setLoading] = useState(false);

	async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setLoading(true);
		const fd = new FormData(e.currentTarget);
		fd.set("id", String(sendId));
		await fetch("/api/admin/pers/send/update", { method: "POST", body: fd });
		setEditing(false);
		setLoading(false);
		router.refresh();
	}

	if (editing) {
		return (
			<form onSubmit={handleUpdate} className="flex flex-col gap-2">
				<select
					name="status"
					defaultValue={currentStatus}
					className="rounded border border-gray-300 px-2 py-1 text-xs"
				>
					{STATUS_OPTIONS.map((opt) => (
						<option key={opt.value} value={opt.value}>
							{opt.label}
						</option>
					))}
				</select>
				<input
					name="response_notes"
					placeholder="Notities"
					className="rounded border border-gray-300 px-2 py-1 text-xs"
				/>
				<input
					name="published_url"
					placeholder="URL publicatie"
					type="url"
					className="rounded border border-gray-300 px-2 py-1 text-xs"
				/>
				<div className="flex gap-1">
					<button
						type="submit"
						disabled={loading}
						className="rounded bg-gray-900 px-2 py-1 text-xs text-white hover:bg-gray-800 disabled:opacity-50"
					>
						Opslaan
					</button>
					<button
						type="button"
						onClick={() => setEditing(false)}
						className="rounded border border-gray-300 px-2 py-1 text-xs hover:bg-gray-50"
					>
						Annuleren
					</button>
				</div>
			</form>
		);
	}

	return (
		<button
			type="button"
			onClick={() => setEditing(true)}
			className="shrink-0 rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700"
		>
			Status bijwerken
		</button>
	);
}
