"use client";

import Image from "next/image";
import {
	type KeyboardEvent,
	useActionState,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { deleteBusinessAction, updateProfile } from "./actions";
import type { EntityField } from "./entity-fields";

interface Entity {
	entityType: "business" | "association" | "gemeente";
	entityId: number;
	name: string;
	values: Record<string, string>;
}

interface CategoryOption {
	id: number;
	name: string;
	parentId: number | null;
}

interface TagSuggestion {
	id: number;
	name: string;
}

/** Group consecutive fields by their `group` property. Ungrouped fields get their own group. */
function groupFields(fields: EntityField[]): { group: string | null; fields: EntityField[] }[] {
	const groups: { group: string | null; fields: EntityField[] }[] = [];
	for (const field of fields) {
		const key = field.group ?? null;
		const last = groups[groups.length - 1];
		if (last && last.group === key) {
			last.fields.push(field);
		} else {
			groups.push({ group: key, fields: [field] });
		}
	}
	return groups;
}

export function ProfileEditForm({
	entities,
	fieldConfig,
	entityTypeLabels,
	allCategories,
	businessCategoryMap,
	businessTagMap,
}: {
	entities: Entity[];
	fieldConfig: Record<string, EntityField[]>;
	entityTypeLabels: Record<string, string>;
	allCategories: CategoryOption[];
	businessCategoryMap: Record<number, number[]>;
	businessTagMap: Record<number, string[]>;
}) {
	const [selectedIndex, setSelectedIndex] = useState(0);
	const entity = entities[selectedIndex];
	const fields = fieldConfig[entity.entityType] ?? [];
	const [state, formAction, pending] = useActionState(updateProfile, {
		success: false,
		error: null,
	});
	const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

	// Image upload state
	const [logoUrl, setLogoUrl] = useState<string>(entity.values.logoUrl ?? "");
	const [imageUrls, setImageUrls] = useState<string[]>(() => {
		const raw = entity.values.imageUrls;
		if (!raw) return [];
		if (Array.isArray(raw)) return raw;
		try {
			const parsed = JSON.parse(raw);
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			return raw
				.split("\n")
				.map((u) => u.trim())
				.filter(Boolean);
		}
	});
	const [uploading, setUploading] = useState<"logo" | "image" | null>(null);
	const logoInputRef = useRef<HTMLInputElement>(null);
	const imageInputRef = useRef<HTMLInputElement>(null);

	// Character counter state for shortDescription
	const [shortDescLen, setShortDescLen] = useState(
		() => (entity.values.shortDescription ?? "").length,
	);

	// Categories state (businesses only)
	const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>(() =>
		entity.entityType === "business" ? (businessCategoryMap[entity.entityId] ?? []) : [],
	);
	const [categorySearch, setCategorySearch] = useState("");
	const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
	const categoryDropdownRef = useRef<HTMLDivElement>(null);

	// Tags state (businesses only)
	const [selectedTags, setSelectedTags] = useState<string[]>(() =>
		entity.entityType === "business" ? (businessTagMap[entity.entityId] ?? []) : [],
	);
	const [tagInput, setTagInput] = useState("");
	const [tagSuggestions, setTagSuggestions] = useState<TagSuggestion[]>([]);
	const [tagSuggestionsOpen, setTagSuggestionsOpen] = useState(false);
	const [tagHighlightIndex, setTagHighlightIndex] = useState(-1);
	const tagDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const tagDropdownRef = useRef<HTMLDivElement>(null);

	// Reset image + category + tag state when entity changes
	useEffect(() => {
		const ent = entities[selectedIndex];
		setLogoUrl(ent.values.logoUrl ?? "");
		const raw = ent.values.imageUrls;
		if (!raw) {
			setImageUrls([]);
		} else if (Array.isArray(raw)) {
			setImageUrls(raw);
		} else {
			try {
				const parsed = JSON.parse(raw);
				setImageUrls(Array.isArray(parsed) ? parsed : []);
			} catch {
				setImageUrls(
					raw
						.split("\n")
						.map((u) => u.trim())
						.filter(Boolean),
				);
			}
		}
		setUploading(null);
		setShortDescLen((ent.values.shortDescription ?? "").length);

		// Reset category/tag state
		if (ent.entityType === "business") {
			setSelectedCategoryIds(businessCategoryMap[ent.entityId] ?? []);
			setSelectedTags(businessTagMap[ent.entityId] ?? []);
		} else {
			setSelectedCategoryIds([]);
			setSelectedTags([]);
		}
		setCategorySearch("");
		setCategoryDropdownOpen(false);
		setTagInput("");
		setTagSuggestions([]);
		setTagSuggestionsOpen(false);
	}, [selectedIndex, entities, businessCategoryMap, businessTagMap]);

	// Close dropdowns on outside click
	useEffect(() => {
		function handleClick(e: MouseEvent) {
			if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target as Node)) {
				setCategoryDropdownOpen(false);
			}
			if (tagDropdownRef.current && !tagDropdownRef.current.contains(e.target as Node)) {
				setTagSuggestionsOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClick);
		return () => document.removeEventListener("mousedown", handleClick);
	}, []);

	// Tag autocomplete fetch
	const fetchTagSuggestions = useCallback(
		(query: string) => {
			if (tagDebounceRef.current) clearTimeout(tagDebounceRef.current);
			if (!query.trim()) {
				setTagSuggestions([]);
				setTagSuggestionsOpen(false);
				return;
			}
			tagDebounceRef.current = setTimeout(async () => {
				try {
					const res = await fetch(`/api/profiel/tags?q=${encodeURIComponent(query.trim())}`);
					if (res.ok) {
						const data = await res.json();
						const filtered = (data.tags as TagSuggestion[]).filter(
							(t) => !selectedTags.some((st) => st.toLowerCase() === t.name.toLowerCase()),
						);
						setTagSuggestions(filtered);
						setTagSuggestionsOpen(filtered.length > 0);
						setTagHighlightIndex(-1);
					}
				} catch {
					/* ignore */
				}
			}, 200);
		},
		[selectedTags],
	);

	function addTag(name: string) {
		const trimmed = name.trim();
		if (!trimmed || trimmed.length > 50) return;
		if (selectedTags.length >= 10) return;
		if (selectedTags.some((t) => t.toLowerCase() === trimmed.toLowerCase())) return;
		setSelectedTags((prev) => [...prev, trimmed]);
		setTagInput("");
		setTagSuggestions([]);
		setTagSuggestionsOpen(false);
		setTagHighlightIndex(-1);
	}

	function handleTagKeyDown(e: KeyboardEvent<HTMLInputElement>) {
		if (e.key === "Enter") {
			e.preventDefault();
			if (tagHighlightIndex >= 0 && tagHighlightIndex < tagSuggestions.length) {
				addTag(tagSuggestions[tagHighlightIndex].name);
			} else if (tagInput.trim()) {
				addTag(tagInput);
			}
		} else if (e.key === "ArrowDown") {
			e.preventDefault();
			setTagHighlightIndex((prev) => Math.min(prev + 1, tagSuggestions.length - 1));
		} else if (e.key === "ArrowUp") {
			e.preventDefault();
			setTagHighlightIndex((prev) => Math.max(prev - 1, -1));
		} else if (e.key === "Escape") {
			setTagSuggestionsOpen(false);
			setTagHighlightIndex(-1);
		}
	}

	// Category helpers
	const parentCategories = allCategories.filter((c) => c.parentId === null);
	const childrenByParent = new Map<number, CategoryOption[]>();
	for (const c of allCategories) {
		if (c.parentId !== null) {
			const existing = childrenByParent.get(c.parentId) ?? [];
			existing.push(c);
			childrenByParent.set(c.parentId, existing);
		}
	}

	function filteredCategories() {
		const q = categorySearch.toLowerCase();
		const result: CategoryOption[] = [];
		for (const parent of parentCategories) {
			const children = childrenByParent.get(parent.id) ?? [];
			const parentMatches = !q || parent.name.toLowerCase().includes(q);
			const matchingChildren = q
				? children.filter((c) => c.name.toLowerCase().includes(q))
				: children;
			if (parentMatches || matchingChildren.length > 0) {
				result.push(parent);
				if (matchingChildren.length > 0) {
					result.push(...matchingChildren);
				} else if (parentMatches && !q) {
					result.push(...children);
				}
			}
		}
		return result;
	}

	async function handleUpload(file: File, type: "logo" | "image") {
		setUploading(type);
		try {
			const formData = new FormData();
			formData.append("file", file);
			formData.append("entityType", entity.entityType);
			formData.append("entityId", String(entity.entityId));
			formData.append("type", type);

			const res = await fetch("/api/profiel/upload", {
				method: "POST",
				body: formData,
			});

			if (!res.ok) {
				const data = await res.json();
				alert(data.error ?? "Upload mislukt");
				return;
			}

			const data = await res.json();
			if (type === "logo") {
				setLogoUrl(data.url);
			} else {
				setImageUrls((prev) => [...prev, data.url]);
			}
		} finally {
			setUploading(null);
		}
	}

	const inputClassName =
		"mt-1 block w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20";

	const grouped = groupFields(fields);

	function renderField(field: EntityField) {
		if (field.type === "logo") {
			return (
				<div key={field.name}>
					<span className="block text-sm font-medium text-gray-700">{field.label}</span>
					<div className="mt-2 flex items-center gap-4">
						{logoUrl ? (
							<div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-gray-50 sm:h-24 sm:w-24">
								<Image src={logoUrl} alt="Logo" fill className="object-contain" />
							</div>
						) : (
							<div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 sm:h-24 sm:w-24">
								<svg
									aria-hidden="true"
									className="h-8 w-8 text-gray-300"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z"
									/>
								</svg>
							</div>
						)}
						<div className="flex min-w-0 flex-1 flex-col gap-2">
							<button
								type="button"
								disabled={uploading !== null}
								onClick={() => logoInputRef.current?.click()}
								className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 sm:w-auto"
							>
								{uploading === "logo" ? "Uploaden..." : "Logo uploaden"}
							</button>
							{logoUrl && (
								<button
									type="button"
									onClick={() => setLogoUrl("")}
									className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 sm:w-auto"
								>
									<svg
										aria-hidden="true"
										className="h-4 w-4"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path
											strokeLinecap="round"
											strokeLinejoin="round"
											d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"
										/>
									</svg>
									Verwijderen
								</button>
							)}
						</div>
					</div>
					<input
						ref={logoInputRef}
						type="file"
						accept="image/jpeg,image/png,image/webp,image/gif"
						className="hidden"
						onChange={(e) => {
							const file = e.target.files?.[0];
							if (file) handleUpload(file, "logo");
							e.target.value = "";
						}}
					/>
					<input type="hidden" name="logoUrl" value={logoUrl} />
				</div>
			);
		}

		if (field.type === "images") {
			return (
				<div key={field.name}>
					<span className="block text-sm font-medium text-gray-700">{field.label}</span>
					<div className="mt-2 grid grid-cols-2 gap-3">
						{imageUrls.map((url, i) => (
							<div
								key={url}
								className="relative aspect-video overflow-hidden rounded-xl border border-gray-200 bg-gray-50"
							>
								<Image src={url} alt={`Afbeelding ${i + 1}`} fill className="object-cover" />
								<button
									type="button"
									onClick={() => setImageUrls((prev) => prev.filter((_, j) => j !== i))}
									className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition-colors hover:bg-red-700"
								>
									<svg
										aria-hidden="true"
										className="h-4 w-4"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
									</svg>
								</button>
							</div>
						))}
						{imageUrls.length < 4 && (
							<button
								type="button"
								disabled={uploading !== null}
								onClick={() => imageInputRef.current?.click()}
								className="flex aspect-video items-center justify-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400 hover:border-[#0C7ABF] hover:text-[#0C7ABF] disabled:opacity-50"
							>
								{uploading === "image" ? (
									<span className="text-sm">Uploaden...</span>
								) : (
									<svg
										aria-hidden="true"
										className="h-8 w-8"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={1.5}
										stroke="currentColor"
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
									</svg>
								)}
							</button>
						)}
					</div>
					<p className="mt-1.5 text-xs text-gray-400">
						Maximaal 4 afbeeldingen. JPG, PNG, WebP of GIF, max 5MB.
					</p>
					<input
						ref={imageInputRef}
						type="file"
						accept="image/jpeg,image/png,image/webp,image/gif"
						className="hidden"
						onChange={(e) => {
							const file = e.target.files?.[0];
							if (file) handleUpload(file, "image");
							e.target.value = "";
						}}
					/>
					<input type="hidden" name="imageUrls" value={imageUrls.join("\n")} />
				</div>
			);
		}

		// Text / textarea / email / tel / url / urls fields
		const isShortDesc = field.name === "shortDescription";
		return (
			<div key={field.name}>
				<label htmlFor={field.name} className="block text-sm font-medium text-gray-700">
					{field.label}
				</label>
				{field.type === "textarea" || field.type === "urls" ? (
					<textarea
						id={field.name}
						name={field.name}
						rows={field.type === "urls" ? 4 : 5}
						placeholder={field.placeholder}
						defaultValue={entity.values[field.name] ?? ""}
						className={inputClassName}
					/>
				) : (
					<input
						id={field.name}
						name={field.name}
						type={field.type}
						maxLength={field.maxLength}
						placeholder={field.placeholder}
						defaultValue={entity.values[field.name] ?? ""}
						className={inputClassName}
						{...(isShortDesc
							? {
									onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
										setShortDescLen(e.target.value.length),
								}
							: {})}
					/>
				)}
				{isShortDesc && field.maxLength ? (
					<p className="mt-1 text-xs text-gray-400">
						{shortDescLen}/{field.maxLength} tekens
					</p>
				) : field.maxLength ? (
					<p className="mt-1 text-xs text-gray-400">Maximaal {field.maxLength} tekens.</p>
				) : null}
				{field.type === "urls" && <p className="mt-1 text-xs text-gray-400">Eén URL per regel.</p>}
			</div>
		);
	}

	return (
		<div>
			{entities.length > 1 && (
				<div className="mb-6">
					<label htmlFor="entity-select" className="block text-sm font-medium text-gray-700">
						Selecteer profiel
					</label>
					<select
						id="entity-select"
						value={selectedIndex}
						onChange={(e) => {
							setSelectedIndex(Number(e.target.value));
							setShowDeleteConfirm(false);
						}}
						className="mt-1 block w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base text-gray-900 focus:border-[#0C7ABF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20"
					>
						{entities.map((ent, i) => (
							<option key={`${ent.entityType}-${ent.entityId}`} value={i}>
								{ent.name} ({entityTypeLabels[ent.entityType] ?? ent.entityType})
							</option>
						))}
					</select>
				</div>
			)}

			{state.success && (
				<div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
					Profiel succesvol bijgewerkt.
				</div>
			)}

			{state.error && (
				<div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
					{state.error}
				</div>
			)}

			<form
				key={`${entity.entityType}-${entity.entityId}`}
				action={formAction}
				className="space-y-4"
			>
				<input type="hidden" name="entityType" value={entity.entityType} />
				<input type="hidden" name="entityId" value={entity.entityId} />

				{grouped.map((section) => (
					<div
						key={section.group ?? "_ungrouped"}
						className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6"
					>
						{section.group && (
							<h3 className="mb-4 text-sm font-semibold text-gray-500">{section.group}</h3>
						)}
						<div className="space-y-4">{section.fields.map(renderField)}</div>
					</div>
				))}

				{/* Categories & Tags — business only */}
				{entity.entityType === "business" && (
					<div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6">
						<h3 className="mb-4 text-sm font-semibold text-gray-500">
							Categorie&euml;n &amp; tags
						</h3>
						<div className="space-y-6">
							{/* Categories picker */}
							<div>
								<span className="block text-sm font-medium text-gray-700">Categorie&euml;n</span>
								<div className="mt-2 flex flex-wrap gap-2">
									{selectedCategoryIds.map((id) => {
										const cat = allCategories.find((c) => c.id === id);
										if (!cat) return null;
										return (
											<span
												key={id}
												className="inline-flex items-center gap-1.5 rounded-full bg-[#0C7ABF]/10 px-3 py-1 text-sm font-medium text-[#0C7ABF]"
											>
												{cat.name}
												<button
													type="button"
													onClick={() =>
														setSelectedCategoryIds((prev) => prev.filter((cId) => cId !== id))
													}
													className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#0C7ABF]/60 hover:bg-[#0C7ABF]/20 hover:text-[#0C7ABF]"
												>
													<svg
														aria-hidden="true"
														className="h-3 w-3"
														fill="none"
														viewBox="0 0 24 24"
														strokeWidth={2.5}
														stroke="currentColor"
													>
														<path
															strokeLinecap="round"
															strokeLinejoin="round"
															d="M6 18L18 6M6 6l12 12"
														/>
													</svg>
												</button>
											</span>
										);
									})}
								</div>
								<div ref={categoryDropdownRef} className="relative mt-2">
									<input
										type="text"
										placeholder={
											selectedCategoryIds.length >= 3 ? "Maximum bereikt" : "Zoek een categorie..."
										}
										disabled={selectedCategoryIds.length >= 3}
										value={categorySearch}
										onChange={(e) => {
											setCategorySearch(e.target.value);
											setCategoryDropdownOpen(true);
										}}
										onFocus={() => setCategoryDropdownOpen(true)}
										className="block w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20 disabled:cursor-not-allowed disabled:opacity-50"
									/>
									{categoryDropdownOpen && selectedCategoryIds.length < 3 && (
										<div className="absolute top-full z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg">
											{filteredCategories().map((cat) => {
												const isParent = cat.parentId === null;
												const isSelected = selectedCategoryIds.includes(cat.id);
												if (isParent) {
													const hasChildren = (childrenByParent.get(cat.id) ?? []).length > 0;
													if (hasChildren) {
														return (
															<div
																key={cat.id}
																className="border-t border-gray-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-400 first:border-t-0"
															>
																{cat.name}
															</div>
														);
													}
													return (
														<button
															key={cat.id}
															type="button"
															disabled={isSelected}
															onClick={() => {
																if (!isSelected) {
																	setSelectedCategoryIds((prev) => [...prev, cat.id]);
																}
																setCategorySearch("");
																setCategoryDropdownOpen(false);
															}}
															className={`w-full px-4 py-2.5 text-left text-sm ${
																isSelected
																	? "cursor-not-allowed bg-gray-50 text-gray-400"
																	: "text-gray-700 hover:bg-[#0C7ABF]/5 hover:text-[#0C7ABF]"
															}`}
														>
															{cat.name}
															{isSelected && (
																<span className="ml-2 text-xs text-gray-400">(geselecteerd)</span>
															)}
														</button>
													);
												}
												return (
													<button
														key={cat.id}
														type="button"
														disabled={isSelected}
														onClick={() => {
															if (!isSelected) {
																setSelectedCategoryIds((prev) => [...prev, cat.id]);
															}
															setCategorySearch("");
															setCategoryDropdownOpen(false);
														}}
														className={`w-full px-4 py-2.5 text-left text-sm ${
															isSelected
																? "cursor-not-allowed bg-gray-50 text-gray-400"
																: "text-gray-700 hover:bg-[#0C7ABF]/5 hover:text-[#0C7ABF]"
														}`}
													>
														<span className="text-gray-300">— </span>
														{cat.name}
														{isSelected && (
															<span className="ml-2 text-xs text-gray-400">(geselecteerd)</span>
														)}
													</button>
												);
											})}
											{filteredCategories().length === 0 && (
												<div className="px-4 py-3 text-sm text-gray-400">
													Geen categorie&euml;n gevonden.
												</div>
											)}
										</div>
									)}
								</div>
								<p className="mt-1.5 text-xs text-gray-400">
									Maximaal 3 categorie&euml;n. Kies de categorie&euml;n die het best bij je bedrijf
									passen.
								</p>
								<input type="hidden" name="categoryIds" value={selectedCategoryIds.join(",")} />
							</div>

							{/* Tags editor */}
							<div>
								<span className="block text-sm font-medium text-gray-700">Tags</span>
								<div className="mt-2 flex flex-wrap gap-2">
									{selectedTags.map((tag) => (
										<span
											key={tag}
											className="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700"
										>
											{tag}
											<button
												type="button"
												onClick={() => setSelectedTags((prev) => prev.filter((t) => t !== tag))}
												className="inline-flex h-4 w-4 items-center justify-center rounded-full text-gray-400 hover:bg-gray-200 hover:text-gray-600"
											>
												<svg
													aria-hidden="true"
													className="h-3 w-3"
													fill="none"
													viewBox="0 0 24 24"
													strokeWidth={2.5}
													stroke="currentColor"
												>
													<path
														strokeLinecap="round"
														strokeLinejoin="round"
														d="M6 18L18 6M6 6l12 12"
													/>
												</svg>
											</button>
										</span>
									))}
								</div>
								<div ref={tagDropdownRef} className="relative mt-2">
									<input
										type="text"
										placeholder={
											selectedTags.length >= 10
												? "Maximum bereikt"
												: "Typ een tag en druk op Enter..."
										}
										disabled={selectedTags.length >= 10}
										value={tagInput}
										onChange={(e) => {
											setTagInput(e.target.value);
											fetchTagSuggestions(e.target.value);
										}}
										onKeyDown={handleTagKeyDown}
										onFocus={() => {
											if (tagSuggestions.length > 0) setTagSuggestionsOpen(true);
										}}
										className="block w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20 disabled:cursor-not-allowed disabled:opacity-50"
									/>
									{tagSuggestionsOpen && tagSuggestions.length > 0 && (
										<div className="absolute top-full z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-lg">
											{tagSuggestions.map((suggestion, idx) => (
												<button
													key={suggestion.id}
													type="button"
													onClick={() => addTag(suggestion.name)}
													className={`w-full px-4 py-2.5 text-left text-sm ${
														idx === tagHighlightIndex
															? "bg-[#0C7ABF]/5 text-[#0C7ABF]"
															: "text-gray-700 hover:bg-gray-50"
													}`}
												>
													{suggestion.name}
												</button>
											))}
										</div>
									)}
								</div>
								<p className="mt-1.5 text-xs text-gray-400">
									Maximaal 10 tags. Beschrijf je producten, diensten en specialisaties.
								</p>
								<input type="hidden" name="tagNames" value={selectedTags.join(",")} />
							</div>
						</div>
					</div>
				)}

				<div
					className="sticky bottom-0 z-10 -mx-4 flex gap-3 border-t border-gray-200 bg-white px-4 py-4 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-2"
					style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
				>
					<a
						href="/profiel"
						className="flex flex-1 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Annuleren
					</a>
					<button
						type="submit"
						disabled={pending || uploading !== null}
						className="flex-1 rounded-xl bg-[#0C7ABF] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0a6aa3] disabled:opacity-50"
					>
						{pending ? "Opslaan..." : "Opslaan"}
					</button>
				</div>
			</form>

			{entity.entityType === "business" && (
				<div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 sm:p-6">
					<h3 className="text-sm font-semibold text-red-900">Bedrijf verwijderen</h3>
					<p className="mt-1 text-sm text-red-700">
						Je bedrijf wordt permanent verwijderd uit de database, inclusief alle gerelateerde
						nieuwsberichten en evenementen. Dit kan niet ongedaan worden gemaakt.
					</p>
					{!showDeleteConfirm ? (
						<button
							type="button"
							onClick={() => setShowDeleteConfirm(true)}
							className="mt-4 rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-100"
						>
							Bedrijf verwijderen...
						</button>
					) : (
						<div className="mt-4">
							<p className="text-sm font-medium text-red-900">
								Weet je zeker dat je "{entity.name}" permanent wilt verwijderen?
							</p>
							<div className="mt-3 flex gap-3">
								<form action={deleteBusinessAction}>
									<input type="hidden" name="entityType" value={entity.entityType} />
									<input type="hidden" name="entityId" value={entity.entityId} />
									<button
										type="submit"
										className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700"
									>
										Ja, definitief verwijderen
									</button>
								</form>
								<button
									type="button"
									onClick={() => setShowDeleteConfirm(false)}
									className="rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
								>
									Annuleren
								</button>
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
