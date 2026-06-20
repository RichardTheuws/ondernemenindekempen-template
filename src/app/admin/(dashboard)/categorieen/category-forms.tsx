"use client";

import { useTransition } from "react";
import { createCategory, deleteCategory, updateCategory } from "./actions";

type Category = {
	id: number;
	name: string;
	description: string | null;
	icon: string | null;
	sortOrder: number;
	parentId: number | null;
};

export function AddCategoryForm({ parentCategories }: { parentCategories: Category[] }) {
	const [isPending, startTransition] = useTransition();

	return (
		<form
			action={(fd) => startTransition(() => createCategory(fd))}
			className="rounded-lg border border-gray-200 bg-white p-6 space-y-4"
		>
			<h3 className="text-base font-semibold text-gray-900">Nieuwe categorie</h3>
			<div className="grid gap-4 sm:grid-cols-2">
				<div>
					<label htmlFor="name" className="block text-sm font-medium text-gray-700">
						Naam
					</label>
					<input
						name="name"
						id="name"
						required
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
				</div>
				<div>
					<label htmlFor="parentId" className="block text-sm font-medium text-gray-700">
						Bovenliggende categorie
					</label>
					<select
						name="parentId"
						id="parentId"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm bg-white"
					>
						<option value="">-- Geen (hoofdcategorie) --</option>
						{parentCategories.map((c) => (
							<option key={c.id} value={c.id}>
								{c.name}
							</option>
						))}
					</select>
				</div>
				<div>
					<label htmlFor="icon" className="block text-sm font-medium text-gray-700">
						Icoon
					</label>
					<input
						name="icon"
						id="icon"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
				</div>
				<div>
					<label htmlFor="sortOrder" className="block text-sm font-medium text-gray-700">
						Sortering
					</label>
					<input
						name="sortOrder"
						id="sortOrder"
						type="number"
						defaultValue={0}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
				</div>
				<div className="sm:col-span-2">
					<label htmlFor="description" className="block text-sm font-medium text-gray-700">
						Beschrijving
					</label>
					<input
						name="description"
						id="description"
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
				</div>
			</div>
			<button
				type="submit"
				disabled={isPending}
				className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
			>
				{isPending ? "Opslaan..." : "Toevoegen"}
			</button>
		</form>
	);
}

export function InlineEditRow({
	category,
	businessCount,
	isChild,
}: {
	category: Category;
	businessCount: number;
	isChild: boolean;
}) {
	const [isPending, startTransition] = useTransition();
	const [isDeleting, startDeleteTransition] = useTransition();

	return (
		<tr>
			<td className={`px-4 py-3 text-sm font-medium text-gray-900 ${isChild ? "pl-10" : ""}`}>
				<form
					action={(fd) => startTransition(() => updateCategory(fd))}
					className="flex items-center gap-2"
				>
					<input type="hidden" name="id" value={category.id} />
					<input type="hidden" name="icon" value={category.icon ?? ""} />
					<input type="hidden" name="sortOrder" value={category.sortOrder} />
					<input
						name="name"
						defaultValue={category.name}
						className="rounded border border-transparent px-1 py-0.5 text-sm hover:border-gray-300 focus:border-gray-500 focus:outline-none"
					/>
					<input
						name="description"
						defaultValue={category.description ?? ""}
						placeholder="Beschrijving..."
						className="hidden rounded border border-transparent px-1 py-0.5 text-sm text-gray-500 hover:border-gray-300 focus:border-gray-500 focus:outline-none sm:block"
					/>
					<button
						type="submit"
						disabled={isPending}
						className="text-xs text-gray-500 hover:text-gray-900"
					>
						{isPending ? "..." : "Opslaan"}
					</button>
				</form>
			</td>
			<td className="px-4 py-3 text-sm text-gray-500">{category.icon ?? "-"}</td>
			<td className="px-4 py-3 text-sm text-gray-500">{category.sortOrder}</td>
			<td className="px-4 py-3 text-sm text-gray-500">{businessCount}</td>
			<td className="px-4 py-3">
				{businessCount === 0 && (
					<form
						action={(fd) =>
							startDeleteTransition(() => {
								if (window.confirm(`Weet je zeker dat je "${category.name}" wilt verwijderen?`)) {
									deleteCategory(fd);
								}
							})
						}
					>
						<input type="hidden" name="id" value={category.id} />
						<button
							type="submit"
							disabled={isDeleting}
							className="text-xs text-red-600 hover:text-red-800 disabled:opacity-50"
						>
							{isDeleting ? "..." : "Verwijderen"}
						</button>
					</form>
				)}
			</td>
		</tr>
	);
}
