"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { deleteBusinessAction, updateBusinessAction } from "./actions";

type Business = {
	id: number;
	name: string;
	slug: string;
	kvk: string | null;
	btw: string | null;
	contactPerson: string | null;
	email: string | null;
	phone: string | null;
	website: string | null;
	street: string | null;
	city: string | null;
	postalCode: string | null;
	province: string | null;
	shortDescription: string | null;
	longDescription: string | null;
	logoUrl: string | null;
	imageUrls: string[] | null;
	status: string;
};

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

const fields: { name: keyof Business; label: string; required?: boolean; type?: string }[] = [
	{ name: "name", label: "Bedrijfsnaam", required: true },
	{ name: "slug", label: "Slug", required: true },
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

export function EditBusinessForm({
	business,
	allCategories,
	currentCategoryIds,
	allTags,
	currentTagIds,
}: {
	business: Business;
	allCategories: Category[];
	currentCategoryIds: number[];
	allTags: Tag[];
	currentTagIds: number[];
}) {
	const updateAction = updateBusinessAction.bind(null, business.id);
	const [state, formAction, isPending] = useActionState(updateAction, null);
	const [isDeleting, startDeleteTransition] = useTransition();

	const [tagSearch, setTagSearch] = useState("");
	const [selectedTags, setSelectedTags] = useState<number[]>(currentTagIds);
	const [logoUrl, setLogoUrl] = useState<string | null>(business.logoUrl);
	const [imageUrls, setImageUrls] = useState<string[]>(business.imageUrls ?? []);
	const [uploading, setUploading] = useState<string | null>(null);

	const messageRef = useRef<HTMLDivElement>(null);
	const logoInputRef = useRef<HTMLInputElement>(null);
	const imageInputRef = useRef<HTMLInputElement>(null);

	// Scroll to message when state changes
	useEffect(() => {
		if (state?.error || state?.success) {
			messageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
		}
	}, [state]);

	// Group categories by parent
	const parentCategories = allCategories.filter((c) => c.parentId === null);
	const childCategories = (parentId: number) =>
		allCategories.filter((c) => c.parentId === parentId);

	// Filter tags by search
	const filteredTags = tagSearch
		? allTags.filter((t) => t.name.toLowerCase().includes(tagSearch.toLowerCase()))
		: allTags;

	async function handleUpload(file: File, type: "logo" | "image") {
		setUploading(type);
		const formData = new FormData();
		formData.append("file", file);
		formData.append("businessId", String(business.id));
		formData.append("type", type);

		const res = await fetch("/api/admin/upload", { method: "POST", body: formData });
		const data = await res.json();
		setUploading(null);

		if (!res.ok) {
			alert(data.error ?? "Upload mislukt");
			return;
		}

		if (type === "logo") {
			setLogoUrl(data.url);
		} else {
			setImageUrls((prev) => [...prev, data.url]);
		}
	}

	return (
		<form action={formAction} className="space-y-6">
			<div ref={messageRef}>
				{state?.error && (
					<div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 shadow-sm">
						{state.error}
					</div>
				)}
				{state?.success && (
					<div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700 shadow-sm">
						Bedrijf succesvol bijgewerkt
					</div>
				)}
			</div>

			{/* Hidden inputs for image URLs */}
			<input type="hidden" name="logoUrl" value={logoUrl ?? ""} />
			{imageUrls.map((url) => (
				<input key={url} type="hidden" name="imageUrls" value={url} />
			))}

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
								type={("type" in field && field.type) || "text"}
								required={field.required}
								defaultValue={(business[field.name as keyof Business] as string) ?? ""}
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
						defaultValue={business.status}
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
						defaultValue={business.shortDescription ?? ""}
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
						defaultValue={business.longDescription ?? ""}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
				</div>
			</div>

			{/* Logo */}
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="mb-4 text-base font-semibold text-gray-900">Logo</h2>
				<div className="flex items-start gap-4">
					<div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
						{logoUrl ? (
							<img src={logoUrl} alt="Logo" className="h-24 w-24 object-contain" />
						) : (
							<span className="text-xs text-gray-400">Geen logo</span>
						)}
					</div>
					<div className="space-y-2">
						<input
							ref={logoInputRef}
							type="file"
							accept="image/jpeg,image/png,image/webp,image/gif"
							className="hidden"
							onChange={(e) => {
								const file = e.target.files?.[0];
								if (file) handleUpload(file, "logo");
							}}
						/>
						<button
							type="button"
							disabled={uploading === "logo"}
							onClick={() => logoInputRef.current?.click()}
							className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
						>
							{uploading === "logo" ? "Uploaden..." : "Logo uploaden"}
						</button>
						{logoUrl && (
							<button
								type="button"
								onClick={() => setLogoUrl(null)}
								className="ml-2 text-sm text-red-600 hover:text-red-800"
							>
								Verwijderen
							</button>
						)}
						<p className="text-xs text-gray-500">JPG, PNG, WebP of GIF. Max 5MB.</p>
					</div>
				</div>
			</div>

			{/* Images */}
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="mb-1 text-base font-semibold text-gray-900">Afbeeldingen</h2>
				<p className="mb-4 text-sm text-gray-500">Maximaal 4 afbeeldingen</p>
				<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
					{imageUrls.map((url) => (
						<div key={url} className="group relative">
							<div className="aspect-video overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
								<img src={url} alt="Bedrijfsafbeelding" className="h-full w-full object-cover" />
							</div>
							<button
								type="button"
								onClick={() => setImageUrls((prev) => prev.filter((u) => u !== url))}
								className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white opacity-0 transition-opacity group-hover:opacity-100"
							>
								<span className="text-xs">x</span>
							</button>
						</div>
					))}
					{imageUrls.length < 4 && (
						<div>
							<input
								ref={imageInputRef}
								type="file"
								accept="image/jpeg,image/png,image/webp,image/gif"
								className="hidden"
								onChange={(e) => {
									const file = e.target.files?.[0];
									if (file) handleUpload(file, "image");
								}}
							/>
							<button
								type="button"
								disabled={uploading === "image"}
								onClick={() => imageInputRef.current?.click()}
								className="flex aspect-video w-full items-center justify-center rounded-lg border-2 border-dashed border-gray-300 text-gray-400 hover:border-gray-400 hover:text-gray-500 disabled:opacity-50"
							>
								{uploading === "image" ? (
									<span className="text-sm">Uploaden...</span>
								) : (
									<span className="text-2xl">+</span>
								)}
							</button>
						</div>
					)}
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
													defaultChecked={currentCategoryIds.includes(child.id)}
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
											defaultChecked={currentCategoryIds.includes(parent.id)}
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

				{/* Hidden inputs for selected tags */}
				{selectedTags.map((tagId) => (
					<input key={tagId} type="hidden" name="tagIds" value={tagId} />
				))}

				{/* Selected tags display */}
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

				{/* Tag search */}
				<input
					type="search"
					value={tagSearch}
					onChange={(e) => setTagSearch(e.target.value)}
					placeholder="Zoek tags..."
					className="mb-3 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500 sm:max-w-xs"
				/>

				{/* Tag list */}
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

			<div className="flex items-center justify-between">
				<div className="flex items-center gap-4">
					<button
						type="submit"
						disabled={isPending}
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{isPending ? "Opslaan..." : "Opslaan"}
					</button>
					<a href="/admin/bedrijven" className="text-sm text-gray-500 hover:text-gray-700">
						Annuleren
					</a>
				</div>
				<button
					type="button"
					disabled={isDeleting}
					onClick={() => {
						if (
							window.confirm(
								`Weet je zeker dat je "${business.name}" wilt verwijderen? Dit kan niet ongedaan worden gemaakt.`,
							)
						) {
							startDeleteTransition(async () => {
								const result = await deleteBusinessAction(business.id);
								if (result.error) alert(result.error);
							});
						}
					}}
					className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
				>
					{isDeleting ? "Verwijderen..." : "Verwijderen"}
				</button>
			</div>
		</form>
	);
}
