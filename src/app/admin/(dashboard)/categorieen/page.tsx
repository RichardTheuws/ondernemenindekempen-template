import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { createCategory } from "./actions";
import { CategoryTable } from "./category-table";

export default async function CategorieenPage() {
	const allCategories = db
		.select()
		.from(categories)
		.orderBy(asc(categories.sortOrder), asc(categories.name))
		.all();

	const parents = allCategories.filter((c) => c.parentId === null);
	const children = allCategories.filter((c) => c.parentId !== null);

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Categorieen</h1>
				<span className="text-sm text-gray-500">{allCategories.length} categorieen</span>
			</div>

			{/* Add category form */}
			<form action={createCategory} className="flex gap-2">
				<input
					name="name"
					type="text"
					placeholder="Nieuwe hoofdcategorie..."
					required
					className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
				<select
					name="parentId"
					className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				>
					<option value="">Hoofdcategorie</option>
					{parents.map((p) => (
						<option key={p.id} value={p.id}>
							Sub van: {p.name}
						</option>
					))}
				</select>
				<button
					type="submit"
					className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
				>
					Toevoegen
				</button>
			</form>

			<CategoryTable parents={parents} subcategories={children} />
		</div>
	);
}
