import { db } from "@/lib/db";
import { gemeenten } from "@/lib/db/schema";
import { asc } from "drizzle-orm";
import { GemeentenTable } from "./gemeenten-table";

export default async function GemeentenBeheerPage() {
	const allGemeenten = db
		.select()
		.from(gemeenten)
		.orderBy(asc(gemeenten.country), asc(gemeenten.name))
		.all();

	const items = allGemeenten.map((g) => ({
		id: g.id,
		name: g.name,
		province: g.province,
		country: g.country,
		dorpen: Array.isArray(g.dorpen) ? g.dorpen : [],
		status: g.status,
	}));

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Gemeenten beheer</h1>
				<span className="text-sm text-gray-500">{allGemeenten.length} gemeenten</span>
			</div>

			{allGemeenten.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen gemeenten</p>
				</div>
			) : (
				<GemeentenTable items={items} />
			)}
		</div>
	);
}
