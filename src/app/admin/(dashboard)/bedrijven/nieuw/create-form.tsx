"use client";

import { useActionState, useState } from "react";
import { createBusinessAction } from "./actions";

type Category = {
	id: number;
	slug: string;
	name: string;
	parentId: number | null;
};

type Tag = {
	id: number;
	slug: string;
	name: string;
};

const fields: { name: string; label: string; required?: boolean; type?: string }[] = [
	{ name: "name", label: "Bedrijfsnaam", required: true },
	{ name: "slug", label: "Slug (wordt automatisch gegenereerd)" },
	{ name: "contactPerson", label: "Contactpersoon" },
	{ name: "email", label: "E-mail", type: "email" },
	{ name: "phone", label: "Telefoon" },
	{ name: "website", label: "Website" },
	{ name: "kvk", label: "KvK-nummer" },
	{ name: "btw", label: "BTW-nummer" },
	{ name: "street", label: "Straat + huisnummer" },
	{ name: "postalCode", label: "Postcode" },
	{ name: "city", label: "Plaats" },
	{ name: "province", label: "Provincie" },
];

export function CreateBusinessForm({
	allCategories,
	allTags,
}: {
	allCategories: Category[];
	allTags: Tag[];
}) {
	const [state, formAction, isPending] = useActionState(createBusinessAction, null);

	const [tagSearch, setTagSearch] = useState("");
	const [selectedTags, setSelectedTags] = useState<number[]>([]);

	// Group categories by parent
	const parentCategories = allCategories.filter((c) => c.parentId === null);
	const childCategories = (parentId: number) =>
		allCategories.filter((c) => c.parentId === parentId);

	// Filter tags by search
	const filteredTags = tagSearch
		? allTags.filter((t) => t.name.toLowerCase().includes(tagSearch.toLowerCase()))
		: allTags;

	return (
		<form action={formAction} className="space-y-6">
			{state?.error && (
				<div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</div>
			)}

			{/* Basic fields */}
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="mb-4 text-base font-semibold text-gray-900">Bedrijfsgegevens</h2>
				<div className="grid gap-4 sm:grid-cols-2">
					{fields.map((field) => (
						<div key={field.name}>
							<label htmlFor={field.name} className="block text-sm font-medium text-gray-700">
								{field.label}
								{field.required && <span className="text-red-500"> *</span>}
							</label>
							<input
								id={field.name}
								name={field.name}
								type={field.type || "text"}
								required={field.required}
								className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
							/>
						</div>
					))}
				</div>

				{/* Status */}
				<div className="mt-4">
					<label htmlFor="status" className="block text-sm font-medium text-gray-700">
						Status
					</label>
					<select
						id="status"
						name="status"
						defaultValue="active"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500 sm:w-auto"
					>
						<option value="active">Actief</option>
						<option value="pending">In afwachting</option>
						<option value="archived">Gearchiveerd</option>
					</select>
				</div>

				{/* Short description */}
				<div className="mt-4">
					<label htmlFor="shortDescription" className="block text-sm font-medium text-gray-700">
						Korte beschrijving (max 140 tekens)
					</label>
					<input
						id="shortDescription"
						name="shortDescription"
						type="text"
						maxLength={140}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</div>

				{/* Long description */}
				<div className="mt-4">
					<label htmlFor="longDescription" className="block text-sm font-medium text-gray-700">
						Uitgebreide beschrijving
					</label>
					<textarea
						id="longDescription"
						name="longDescription"
						rows={6}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</div>
			</div>

			{/* Categories */}
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="mb-1 text-base font-semibold text-gray-900">Categorieen</h2>
				<p className="mb-4 text-sm text-gray-500">Selecteer maximaal 3 categorieen</p>
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{parentCategories.map((parent) => {
						const children = childCategories(parent.id);
						return (
							<div key={parent.id} className="space-y-1">
								<p className="text-sm font-medium text-gray-900">{parent.name}</p>
								{children.length > 0 ? (
									<div className="ml-2 space-y-1">
										{children.map((child) => (
											<label
												key={child.id}
												className="flex items-center gap-2 text-sm text-gray-700"
											>
												<input
													type="checkbox"
													name="categoryIds"
													value={child.id}
													className="rounded border-gray-300 text-gray-900 focus:ring-gray-500"
												/>
												{child.name}
											</label>
										))}
									</div>
								) : (
									<label className="ml-2 flex items-center gap-2 text-sm text-gray-700">
										<input
											type="checkbox"
											name="categoryIds"
											value={parent.id}
											className="rounded border-gray-300 text-gray-900 focus:ring-gray-500"
										/>
										{parent.name}
									</label>
								)}
							</div>
						);
					})}
				</div>
			</div>

			{/* Tags */}
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="mb-1 text-base font-semibold text-gray-900">Tags</h2>
				<p className="mb-4 text-sm text-gray-500">
					Producten en activiteiten ({selectedTags.length} geselecteerd)
				</p>

				{selectedTags.map((tagId) => (
					<input key={tagId} type="hidden" name="tagIds" value={tagId} />
				))}

				{selectedTags.length > 0 && (
					<div className="mb-4 flex flex-wrap gap-1.5">
						{selectedTags.map((tagId) => {
							const tag = allTags.find((t) => t.id === tagId);
							if (!tag) return null;
							return (
								<button
									key={tagId}
									type="button"
									onClick={() => setSelectedTags((prev) => prev.filter((id) => id !== tagId))}
									className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-red-100 hover:text-red-700"
								>
									{tag.name}
									<svg
										className="h-3 w-3"
										fill="none"
										viewBox="0 0 24 24"
										stroke="currentColor"
										role="img"
										aria-label="Verwijder tag"
									>
										<title>Verwijder tag</title>
										<path
											strokeLinecap="round"
											strokeLinejoin="round"
											strokeWidth={2}
											d="M6 18L18 6M6 6l12 12"
										/>
									</svg>
								</button>
							);
						})}
					</div>
				)}

				<input
					type="search"
					value={tagSearch}
					onChange={(e) => setTagSearch(e.target.value)}
					placeholder="Zoek tags..."
					className="mb-3 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500 sm:max-w-xs"
				/>

				<div className="max-h-60 overflow-y-auto rounded-md border border-gray-200">
					<div className="grid grid-cols-2 gap-x-4 p-3 sm:grid-cols-3 lg:grid-cols-4">
						{filteredTags.map((tag) => {
							const isSelected = selectedTags.includes(tag.id);
							return (
								<label
									key={tag.id}
									className={`flex items-center gap-2 rounded px-1.5 py-1 text-sm ${
										isSelected ? "font-medium text-gray-900" : "text-gray-600"
									}`}
								>
									<input
										type="checkbox"
										checked={isSelected}
										onChange={(e) => {
											if (e.target.checked) {
												setSelectedTags((prev) => [...prev, tag.id]);
											} else {
												setSelectedTags((prev) => prev.filter((id) => id !== tag.id));
											}
										}}
										className="rounded border-gray-300 text-gray-900 focus:ring-gray-500"
									/>
									{tag.name}
								</label>
							);
						})}
					</div>
					{filteredTags.length === 0 && (
						<p className="p-3 text-center text-sm text-gray-500">Geen tags gevonden</p>
					)}
				</div>
			</div>

			<div className="flex items-center gap-4">
				<button
					type="submit"
					disabled={isPending}
					className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
				>
					{isPending ? "Aanmaken..." : "Bedrijf aanmaken"}
				</button>
				<a href="/admin/bedrijven" className="text-sm text-gray-500 hover:text-gray-700">
					Annuleren
				</a>
			</div>
		</form>
	);
}
