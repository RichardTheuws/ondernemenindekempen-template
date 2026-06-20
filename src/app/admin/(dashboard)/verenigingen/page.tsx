import { db } from "@/lib/db";
import { associations } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { VerenigingenTable } from "./verenigingen-table";

export default async function VerenigingenPage() {
	const allAssociations = db
		.select()
		.from(associations)
		.orderBy(asc(associations.sortOrder), asc(associations.name))
		.all();

	const items = allAssociations.map((a) => ({
		id: a.id,
		name: a.name,
		slug: a.slug,
		section: a.section,
		location: a.location,
		status: a.status,
	}));

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Verenigingen</h1>
				<span className="text-sm text-gray-500">{allAssociations.length} verenigingen</span>
			</div>

			{allAssociations.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen verenigingen</p>
				</div>
			) : (
				<VerenigingenTable items={items} />
			)}
		</div>
	);
}
