import { sqlite } from "@/lib/db";
import { createTag } from "./actions";
import { TagTable } from "./tag-table";

type TagRow = {
	id: number;
	name: string;
	slug: string;
	usage_count: number;
};

export default async function TagsPage() {
	const allTags = sqlite
		.prepare(
			`SELECT t.id, t.name, t.slug, COUNT(bt.business_id) as usage_count
			 FROM tags t
			 LEFT JOIN business_tags bt ON bt.tag_id = t.id
			 GROUP BY t.id
			 ORDER BY usage_count DESC, t.name ASC`,
		)
		.all() as TagRow[];

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Tags</h1>
				<span className="text-sm text-gray-500">{allTags.length} tags</span>
			</div>

			{/* Add tag form */}
			<form action={createTag} className="flex gap-2">
				<input
					name="name"
					type="text"
					placeholder="Nieuwe tag..."
					required
					className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
				<button
					type="submit"
					className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
				>
					Toevoegen
				</button>
			</form>

			{allTags.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen tags</p>
				</div>
			) : (
				<TagTable tags={allTags} />
			)}
		</div>
	);
}
