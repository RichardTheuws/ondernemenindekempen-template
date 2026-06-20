"use client";

import { useActionState, useState } from "react";
import { createEvent } from "./actions";

interface Entity {
	entityType: "business" | "association" | "gemeente";
	entityId: number;
	name: string;
}

interface GemeenteOption {
	slug: string;
	name: string;
}

const EVENT_TYPES = [
	{ value: "overig", label: "Overig" },
	{ value: "netwerkborrel", label: "Netwerkborrel" },
	{ value: "workshop", label: "Workshop" },
	{ value: "lezing", label: "Lezing" },
	{ value: "markt", label: "Markt" },
] as const;

export function EvenementForm({
	entities,
	gemeenten,
}: {
	entities: Entity[];
	gemeenten: GemeenteOption[];
}) {
	const [selectedIndex, setSelectedIndex] = useState(0);
	const entity = entities[selectedIndex];
	const [state, formAction, pending] = useActionState(createEvent, {
		success: false,
		error: null,
	});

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
							Organiseren namens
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
					<label htmlFor="description" className="block text-sm font-medium text-gray-700">
						Beschrijving
					</label>
					<textarea
						id="description"
						name="description"
						rows={6}
						required
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div>
						<label htmlFor="eventType" className="block text-sm font-medium text-gray-700">
							Type evenement
						</label>
						<select
							id="eventType"
							name="eventType"
							className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						>
							{EVENT_TYPES.map((t) => (
								<option key={t.value} value={t.value}>
									{t.label}
								</option>
							))}
						</select>
					</div>

					<div>
						<label htmlFor="costType" className="block text-sm font-medium text-gray-700">
							Kosten
						</label>
						<select
							id="costType"
							name="costType"
							className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						>
							<option value="unknown">Onbekend</option>
							<option value="free">Gratis</option>
							<option value="paid">Betaald</option>
						</select>
					</div>
				</div>

				<div>
					<label htmlFor="costDescription" className="block text-sm font-medium text-gray-700">
						Kostenomschrijving (optioneel)
					</label>
					<input
						id="costDescription"
						name="costDescription"
						type="text"
						placeholder="Bijv. Gratis voor leden, niet-leden betalen 15 euro"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div>
					<label htmlFor="location" className="block text-sm font-medium text-gray-700">
						Locatie (optioneel)
					</label>
					<input
						id="location"
						name="location"
						type="text"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						placeholder="Bijv. Markt 1, Eersel"
					/>
				</div>

				<div>
					<label htmlFor="gemeenteSlug" className="block text-sm font-medium text-gray-700">
						Gemeente (optioneel)
					</label>
					<select
						id="gemeenteSlug"
						name="gemeenteSlug"
						className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					>
						<option value="">-- Selecteer gemeente --</option>
						{gemeenten.map((g) => (
							<option key={g.slug} value={g.slug}>
								{g.name}
							</option>
						))}
					</select>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div>
						<label htmlFor="startDate" className="block text-sm font-medium text-gray-700">
							Startdatum
						</label>
						<input
							id="startDate"
							name="startDate"
							type="date"
							required
							className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						/>
					</div>

					<div>
						<label htmlFor="endDate" className="block text-sm font-medium text-gray-700">
							Einddatum (optioneel)
						</label>
						<input
							id="endDate"
							name="endDate"
							type="date"
							className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						/>
					</div>
				</div>

				<div>
					<label htmlFor="websiteUrl" className="block text-sm font-medium text-gray-700">
						Website URL (optioneel)
					</label>
					<input
						id="websiteUrl"
						name="websiteUrl"
						type="url"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						placeholder="https://"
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
						{pending ? "Aanmaken..." : "Evenement aanmaken"}
					</button>
				</div>
			</form>
		</div>
	);
}
