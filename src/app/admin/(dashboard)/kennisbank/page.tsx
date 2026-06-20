import { db } from "@/lib/db";
import { articles } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import Link from "next/link";

export default async function KennisbankAdminPage() {
	const allArticles = db.select().from(articles).orderBy(desc(articles.createdAt)).all();

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Kennisbank</h1>
				<span className="text-sm text-gray-500">{allArticles.length} artikelen</span>
			</div>

			{allArticles.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen artikelen</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
					<table className="min-w-full divide-y divide-gray-200">
						<thead className="bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Titel
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Categorie
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Auteur
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Gepubliceerd
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{allArticles.map((a) => (
								<tr key={a.id}>
									<td className="px-4 py-3 text-sm font-medium text-gray-900">
										<Link href={`/kennisbank/${a.slug}`} className="hover:underline">
											{a.title}
										</Link>
									</td>
									<td className="px-4 py-3 text-sm text-gray-500">{a.category}</td>
									<td className="px-4 py-3 text-sm text-gray-500">{a.author}</td>
									<td className="px-4 py-3 text-sm text-gray-500">
										{a.publishedAt
											? new Date(a.publishedAt).toLocaleDateString("nl-NL")
											: "Concept"}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
