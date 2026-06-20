import { db } from "@/lib/db";
import { businessCategories, businessTags, businesses, categories, tags } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { EditBusinessForm } from "./edit-form";

export default async function EditBusinessPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const businessId = Number.parseInt(id, 10);

	if (Number.isNaN(businessId)) notFound();

	const business = db.select().from(businesses).where(eq(businesses.id, businessId)).get();

	if (!business) notFound();

	// Fetch all categories (grouped by parent)
	const allCategories = db
		.select()
		.from(categories)
		.orderBy(categories.sortOrder, categories.name)
		.all();

	// Fetch current business categories
	const currentCategoryIds = db
		.select({ categoryId: businessCategories.categoryId })
		.from(businessCategories)
		.where(eq(businessCategories.businessId, businessId))
		.all()
		.map((r) => r.categoryId);

	// Fetch all tags
	const allTags = db.select().from(tags).orderBy(tags.name).all();

	// Fetch current business tags
	const currentTagIds = db
		.select({ tagId: businessTags.tagId })
		.from(businessTags)
		.where(eq(businessTags.businessId, businessId))
		.all()
		.map((r) => r.tagId);

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-4">
				<a href="/admin/bedrijven" className="text-sm text-gray-500 hover:text-gray-700">
					&larr; Terug
				</a>
				<h1 className="text-2xl font-bold text-gray-900">{business.name} bewerken</h1>
			</div>

			<EditBusinessForm
				business={business}
				allCategories={allCategories}
				currentCategoryIds={currentCategoryIds}
				allTags={allTags}
				currentTagIds={currentTagIds}
			/>
		</div>
	);
}
