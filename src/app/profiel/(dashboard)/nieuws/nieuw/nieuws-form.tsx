"use client";

import { useActionState, useState } from "react";
import { createNews } from "./actions";

interface Entity {
	entityType: "business" | "association" | "gemeente";
	entityId: number;
	name: string;
}

export function NieuwsForm({ entities }: { entities: Entity[] }) {
	const [selectedIndex, setSelectedIndex] = useState(0);
	const entity = entities[selectedIndex];
	const [state, formAction, pending] = useActionState(createNews, { success: false, error: null });

	return (
		<div>
			{state.error && (
				<div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
					{state.error}
				</div>
			)}

			<form
				action={formAction}
				className="space-y-5 rounded-lg border border-gray-200 bg-white p-6"
			>
				<input type="hidden" name="entityType" value={entity.entityType} />
				<input type="hidden" name="entityId" value={entity.entityId} />

				{entities.length > 1 && (
					<div>
						<label htmlFor="entity-select" className="block text-sm font-medium text-gray-700">
							Publiceren namens
						</label>
						<select
							id="entity-select"
							value={selectedIndex}
							onChange={(e) => setSelectedIndex(Number(e.target.value))}
							className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						>
							{entities.map((ent, i) => (
								<option key={`${ent.entityType}-${ent.entityId}`} value={i}>
									{ent.name}
								</option>
							))}
						</select>
					</div>
				)}

				<div>
					<label htmlFor="title" className="block text-sm font-medium text-gray-700">
						Titel
					</label>
					<input
						id="title"
						name="title"
						type="text"
						required
						maxLength={200}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div>
					<label htmlFor="content" className="block text-sm font-medium text-gray-700">
						Inhoud
					</label>
					<textarea
						id="content"
						name="content"
						rows={8}
						required
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div>
					<label htmlFor="imageUrl" className="block text-sm font-medium text-gray-700">
						Afbeelding URL (optioneel)
					</label>
					<input
						id="imageUrl"
						name="imageUrl"
						type="url"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div className="flex items-center justify-end gap-3 border-t border-gray-100 pt-5">
					<a href="/profiel" className="text-sm font-medium text-gray-600 hover:text-gray-900">
						Annuleren
					</a>
					<button
						type="submit"
						disabled={pending}
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{pending ? "Publiceren..." : "Publiceren"}
					</button>
				</div>
			</form>
		</div>
	);
}
