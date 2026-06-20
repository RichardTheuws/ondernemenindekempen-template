import { db } from "@/lib/db";
import { categories, tags } from "@/lib/db/schema";
import { CreateBusinessForm } from "./create-form";

export default async function NewBusinessPage() {
	const allCategories = db
		.select()
		.from(categories)
		.orderBy(categories.sortOrder, categories.name)
		.all();
	const allTags = db.select().from(tags).orderBy(tags.name).all();

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-4">
				<a href="/admin/bedrijven" className="text-sm text-gray-500 hover:text-gray-700">
					&larr; Terug
				</a>
				<h1 className="text-2xl font-bold text-gray-900">Nieuw bedrijf</h1>
			</div>

			<CreateBusinessForm allCategories={allCategories} allTags={allTags} />
		</div>
	);
}
