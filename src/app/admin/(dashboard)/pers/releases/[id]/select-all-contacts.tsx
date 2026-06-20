"use client";

import {
	RECIPIENT_CATEGORY_LABELS,
	type RecipientCategory,
	isPressType,
	recipientCategory,
} from "@/lib/press/recipient";
import { useState } from "react";

interface Contact {
	id: number;
	organization: string;
	email: string | null;
	tier: number;
	type: string;
}

const CATEGORY_BADGE: Record<RecipientCategory, string> = {
	pers: "bg-blue-100 text-blue-800",
	vereniging: "bg-amber-100 text-amber-800",
	gemeente: "bg-purple-100 text-purple-800",
};

export function SelectAllContacts({ contacts }: { contacts: Contact[] }) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [acknowledged, setAcknowledged] = useState(false);

	function toggle(id: number) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function selectPress() {
		setSelected(new Set(contacts.filter((c) => isPressType(c.type)).map((c) => c.id)));
		setAcknowledged(false);
	}

	function clearAll() {
		setSelected(new Set());
		setAcknowledged(false);
	}

	const nonPressSelected = contacts.filter((c) => selected.has(c.id) && !isPressType(c.type));
	const total = selected.size;
	const blocked = total === 0 || (nonPressSelected.length > 0 && !acknowledged);

	return (
		<>
			<div className="mb-3 flex gap-3">
				<button
					type="button"
					onClick={selectPress}
					className="text-xs text-gray-500 underline hover:text-gray-700"
				>
					Selecteer alle pers
				</button>
				<button
					type="button"
					onClick={clearAll}
					className="text-xs text-gray-500 underline hover:text-gray-700"
				>
					Deselecteren
				</button>
			</div>
			<div className="max-h-64 space-y-1 overflow-y-auto">
				{contacts.map((contact) => {
					const category = recipientCategory(contact.type);
					return (
						<label
							key={contact.id}
							className="flex items-center gap-2 rounded px-2 py-1 hover:bg-gray-50"
						>
							<input
								type="checkbox"
								name="contact_ids"
								value={contact.id}
								checked={selected.has(contact.id)}
								onChange={() => toggle(contact.id)}
								className="rounded border-gray-300"
							/>
							<span className="text-sm text-gray-900">{contact.organization}</span>
							<span
								className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${CATEGORY_BADGE[category]}`}
							>
								{RECIPIENT_CATEGORY_LABELS[category]}
							</span>
							<span className="text-xs text-gray-400">{contact.email}</span>
							<span className="text-[10px] text-gray-400">Tier {contact.tier}</span>
						</label>
					);
				})}
			</div>

			{nonPressSelected.length > 0 && (
				<div className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900">
					<p className="text-sm font-medium">
						Let op: {nonPressSelected.length} niet-pers ontvanger(s) geselecteerd
					</p>
					<p className="mt-1 text-xs leading-relaxed">
						{nonPressSelected.map((c) => c.organization).join(", ")}{" "}
						{nonPressSelected.length === 1 ? "is" : "zijn"} een vereniging of gemeente, geen pers.
						Een persbericht met een redactie-aanhef hoort hier meestal niet — die contacten lopen
						via de partner/activatie-flow.
					</p>
					<label className="mt-2 flex items-center gap-2 text-xs">
						<input
							type="checkbox"
							checked={acknowledged}
							onChange={(e) => setAcknowledged(e.target.checked)}
							className="rounded border-amber-400"
						/>
						Ja, ik wil deze niet-pers contacten bewust aanschrijven
					</label>
				</div>
			)}

			<div className="mt-3">
				<button
					type="submit"
					disabled={blocked}
					className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
				>
					Versturen{total > 0 ? ` (${total})` : ""}
				</button>
			</div>
		</>
	);
}
