"use client";

import {
	type ContactPreferences,
	type CreateListingRequest,
	DEFAULT_CONTACT_PREFERENCES,
	LISTING_CONTACT_METHODS,
	LISTING_CONTACT_METHOD_LABELS,
	LISTING_DEFAULT_VALID_DAYS,
	LISTING_TYPES,
	LISTING_TYPE_LABELS,
	type ListingContactMethod,
	type ListingCountry,
	type ListingType,
} from "@/lib/classifieds/types";
import { useCallback, useEffect, useState } from "react";

interface Props {
	categories: Array<{ id: number; name: string }>;
	gemeenten: Array<{ slug: string; name: string }>;
}

/**
 * Single-page form met progressive disclosure per type (brief 04 §4.8).
 *
 *   Stap 1 ALTIJD zichtbaar: type-picker (5 tegels).
 *   Stap 2 zichtbaar na type-keuze: titel, beschrijving, categorie.
 *   Stap 3 conditioneel per type:
 *     - aanbod / overstock:     prijs + BTW-toggle + geldig_tot
 *     - vraag:                   geen prijs, wel geldig_tot
 *     - samenwerking:           geen prijs, geen expiry-benadruk
 *     - overflow:               geen prijs vereist, wel geldig_tot
 *   Altijd: gemeente, country (NL/BE), contact-voorkeuren.
 *
 * Autosave naar localStorage elke 10 sec via `setInterval` (plain setState
 * persistence). Key: `classifieds-draft:v1`. Bij succes-submit wissen.
 */
const STORAGE_KEY = "classifieds-draft:v1";

interface DraftState {
	type: ListingType | null;
	title: string;
	description: string;
	categoryId: string;
	country: ListingCountry;
	gemeenteSlug: string;
	priceEuros: string;
	priceVatIncluded: boolean;
	priceOnRequest: boolean;
	validUntilDays: number;
	contact: ContactPreferences;
}

const EMPTY: DraftState = {
	type: null,
	title: "",
	description: "",
	categoryId: "",
	country: "nl",
	gemeenteSlug: "",
	priceEuros: "",
	priceVatIncluded: false,
	priceOnRequest: false,
	validUntilDays: LISTING_DEFAULT_VALID_DAYS,
	contact: { ...DEFAULT_CONTACT_PREFERENCES },
};

export default function NewListingForm({ categories, gemeenten }: Props) {
	const [state, setState] = useState<DraftState>(EMPTY);
	const [error, setError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);
	const [hydrated, setHydrated] = useState(false);

	// Hydrate draft from localStorage on mount.
	useEffect(() => {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw) as Partial<DraftState>;
				setState((prev) => ({ ...prev, ...parsed }));
			}
		} catch {
			// Swallow — malformed localStorage shouldn't break the form.
		}
		setHydrated(true);
	}, []);

	// Autosave every 10s.
	useEffect(() => {
		if (!hydrated) return;
		const interval = setInterval(() => {
			try {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
			} catch {
				// Quota exceeded — ignore.
			}
		}, 10000);
		return () => clearInterval(interval);
	}, [state, hydrated]);

	const showPriceField =
		state.type === "aanbod" || state.type === "overstock" || state.type === "overflow";
	const showExpiry = state.type !== null && state.type !== "samenwerking";

	const handleSubmit = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			setError(null);
			if (!state.type) {
				setError("Kies eerst een type.");
				return;
			}
			if (state.title.trim().length < 6) {
				setError("Titel minimaal 6 tekens.");
				return;
			}
			if (state.description.trim().length < 20) {
				setError("Omschrijving minimaal 20 tekens.");
				return;
			}
			if (!state.gemeenteSlug) {
				setError("Kies een gemeente.");
				return;
			}
			if (
				!state.contact.messaging &&
				!state.contact.email &&
				!state.contact.phone &&
				!state.contact.telegram
			) {
				setError("Kies minstens één contactmethode.");
				return;
			}
			const priceCents = (() => {
				if (!showPriceField || state.priceOnRequest) return undefined;
				if (!state.priceEuros.trim()) return undefined;
				const val = Number.parseFloat(state.priceEuros.replace(",", "."));
				if (!Number.isFinite(val) || val < 0) return undefined;
				return Math.round(val * 100);
			})();
			const payload: CreateListingRequest = {
				type: state.type,
				title: state.title.trim(),
				description: state.description.trim(),
				categoryId: state.categoryId ? Number(state.categoryId) : undefined,
				country: state.country,
				gemeenteSlug: state.gemeenteSlug || undefined,
				priceCents,
				priceVatIncluded: state.priceVatIncluded,
				validUntilDays: showExpiry ? state.validUntilDays : undefined,
				contactPreferences: state.contact,
			};
			setSubmitting(true);
			try {
				const res = await fetch("/api/vraag-en-aanbod", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(payload),
				});
				const data = (await res.json().catch(() => null)) as
					| { ok: true; url: string; slug: string }
					| { ok: false; error: { message: string } }
					| null;
				if (!res.ok || !data || !("ok" in data) || !data.ok) {
					const msg =
						data && "ok" in data && data.ok === false
							? data.error.message
							: "Plaatsen mislukt. Probeer opnieuw.";
					setError(msg);
					return;
				}
				try {
					localStorage.removeItem(STORAGE_KEY);
				} catch {
					/* ignore */
				}
				window.location.href = `/vraag-en-aanbod/${data.slug}`;
			} catch {
				setError("Netwerkfout. Probeer opnieuw.");
			} finally {
				setSubmitting(false);
			}
		},
		[state, showPriceField, showExpiry],
	);

	return (
		<form onSubmit={handleSubmit} className="space-y-6">
			{/* Stap 1 — type picker */}
			<fieldset>
				<legend className="mb-2 text-sm font-semibold text-gray-900">
					Stap 1 — Wat voor soort plaatsing is dit?
				</legend>
				<div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
					{LISTING_TYPES.map((t) => {
						const active = state.type === t;
						return (
							<label
								key={t}
								className={`cursor-pointer rounded-lg border p-3 text-sm ${
									active
										? "border-[#0C7ABF] bg-blue-50 text-[#0C7ABF]"
										: "border-gray-300 bg-white text-gray-700"
								}`}
							>
								<input
									type="radio"
									name="type"
									value={t}
									checked={active}
									onChange={() => setState((s) => ({ ...s, type: t }))}
									className="sr-only"
								/>
								<span className="font-medium">{LISTING_TYPE_LABELS[t]}</span>
								<span className="mt-1 block text-xs text-gray-500">{HINTS[t]}</span>
							</label>
						);
					})}
				</div>
			</fieldset>

			{state.type ? (
				<>
					{/* Stap 2 — titel + beschrijving + categorie */}
					<fieldset className="space-y-3">
						<legend className="text-sm font-semibold text-gray-900">Stap 2 — Omschrijving</legend>
						<label className="block text-sm text-gray-700">
							Titel
							<input
								type="text"
								value={state.title}
								onChange={(e) => setState((s) => ({ ...s, title: e.target.value }))}
								maxLength={120}
								placeholder="Duidelijk en concreet — bijv. 'Overstock M12 bouten 10.9'"
								className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
							<span className="mt-1 block text-xs text-gray-400">{state.title.length}/120</span>
						</label>
						<label className="block text-sm text-gray-700">
							Omschrijving
							<textarea
								value={state.description}
								onChange={(e) => setState((s) => ({ ...s, description: e.target.value }))}
								rows={6}
								maxLength={10000}
								placeholder="Wat bied je aan? Specificaties, conditie, afhaallocatie, vereisten..."
								className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
							<span className="mt-1 block text-xs text-gray-400">
								{state.description.length}/10000 — minimaal 20 tekens
							</span>
						</label>
						<label className="block text-sm text-gray-700">
							Categorie
							<select
								value={state.categoryId}
								onChange={(e) => setState((s) => ({ ...s, categoryId: e.target.value }))}
								className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
							>
								<option value="">Kies een categorie (optioneel)</option>
								{categories.map((c) => (
									<option key={c.id} value={c.id}>
										{c.name}
									</option>
								))}
							</select>
						</label>
					</fieldset>

					{/* Stap 3 — locatie + prijs + contact */}
					<fieldset className="space-y-3">
						<legend className="text-sm font-semibold text-gray-900">Stap 3 — Details</legend>

						<div className="grid gap-3 sm:grid-cols-2">
							<label className="block text-sm text-gray-700">
								Land
								<select
									value={state.country}
									onChange={(e) =>
										setState((s) => ({
											...s,
											country: e.target.value as ListingCountry,
										}))
									}
									className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
								>
									<option value="nl">Nederland</option>
									<option value="be">België</option>
								</select>
							</label>
							<label className="block text-sm text-gray-700">
								Gemeente
								<select
									value={state.gemeenteSlug}
									onChange={(e) => setState((s) => ({ ...s, gemeenteSlug: e.target.value }))}
									className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900"
								>
									<option value="">Kies gemeente</option>
									{gemeenten.map((g) => (
										<option key={g.slug} value={g.slug}>
											{g.name}
										</option>
									))}
								</select>
							</label>
						</div>

						{showPriceField ? (
							<div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
								<div className="flex items-center gap-2 text-sm text-gray-700">
									<label className="inline-flex items-center gap-1">
										<input
											type="checkbox"
											checked={state.priceOnRequest}
											onChange={(e) =>
												setState((s) => ({ ...s, priceOnRequest: e.target.checked }))
											}
										/>
										Prijs op aanvraag
									</label>
								</div>
								{!state.priceOnRequest ? (
									<>
										<label className="mt-2 block text-sm text-gray-700">
											Prijs (€)
											<input
												type="text"
												inputMode="decimal"
												value={state.priceEuros}
												onChange={(e) => setState((s) => ({ ...s, priceEuros: e.target.value }))}
												placeholder="bv. 12,50"
												className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
											/>
										</label>
										<div className="mt-2 flex items-center gap-3 text-sm">
											<label className="inline-flex items-center gap-1">
												<input
													type="radio"
													name="btw"
													checked={!state.priceVatIncluded}
													onChange={() => setState((s) => ({ ...s, priceVatIncluded: false }))}
												/>
												Excl. BTW
											</label>
											<label className="inline-flex items-center gap-1">
												<input
													type="radio"
													name="btw"
													checked={state.priceVatIncluded}
													onChange={() => setState((s) => ({ ...s, priceVatIncluded: true }))}
												/>
												Incl. BTW
											</label>
										</div>
									</>
								) : null}
							</div>
						) : null}

						{showExpiry ? (
							<label className="block text-sm text-gray-700">
								Geldig hoeveel dagen?
								<input
									type="number"
									min={1}
									max={180}
									value={state.validUntilDays}
									onChange={(e) =>
										setState((s) => ({
											...s,
											validUntilDays: Math.max(1, Math.min(180, Number(e.target.value) || 30)),
										}))
									}
									className="mt-1 block w-32 rounded-md border border-gray-300 px-3 py-2 text-sm"
								/>
								<span className="mt-1 block text-xs text-gray-400">
									Standaard 30 dagen. Je kunt verlengen tot totaal 180 dagen.
								</span>
							</label>
						) : null}

						<fieldset>
							<legend className="text-sm font-medium text-gray-700">Contactvoorkeuren</legend>
							<div className="mt-1 space-y-1.5">
								{LISTING_CONTACT_METHODS.map((m) => (
									<label key={m} className="flex items-center gap-2 text-sm text-gray-700">
										<input
											type="checkbox"
											checked={state.contact[m]}
											onChange={(e) =>
												setState((s) => ({
													...s,
													contact: { ...s.contact, [m]: e.target.checked } as ContactPreferences,
												}))
											}
										/>
										{LISTING_CONTACT_METHOD_LABELS[m as ListingContactMethod]}
									</label>
								))}
							</div>
						</fieldset>
					</fieldset>
				</>
			) : null}

			{error ? (
				<div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
					{error}
				</div>
			) : null}

			<div className="flex items-center justify-end gap-2">
				<button
					type="button"
					onClick={() => {
						if (confirm("Concept wissen?")) {
							setState(EMPTY);
							try {
								localStorage.removeItem(STORAGE_KEY);
							} catch {
								/* ignore */
							}
						}
					}}
					className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
				>
					Concept wissen
				</button>
				<button
					type="submit"
					disabled={submitting || !state.type}
					className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
				>
					{submitting ? "Plaatsen…" : "Plaats"}
				</button>
			</div>
		</form>
	);
}

const HINTS: Record<ListingType, string> = {
	aanbod: "Product of dienst die je aanbiedt",
	vraag: "Je zoekt iets",
	samenwerking: "Partner of co-creatie gezocht",
	overstock: "Restvoorraad of seizoensoverschot",
	overflow: "Werk-overflow — doorgeven aan collega",
};
