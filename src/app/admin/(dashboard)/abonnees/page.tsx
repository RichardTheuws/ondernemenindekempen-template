import { db } from "@/lib/db";
import { subscribers } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export default async function AbonneesPage() {
	const allSubscribers = db.select().from(subscribers).orderBy(desc(subscribers.createdAt)).all();

	const active = allSubscribers.filter((s) => s.status === "active");

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Abonnees</h1>
				<span className="text-sm text-gray-500">
					{active.length} actief / {allSubscribers.length} totaal
				</span>
			</div>

			{allSubscribers.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen abonnees</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
					<table className="min-w-full divide-y divide-gray-200">
						<thead className="bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									E-mail
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Naam
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Gemeente
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Status
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Aangemeld
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{allSubscribers.map((s) => (
								<tr key={s.id}>
									<td className="px-4 py-3 text-sm text-gray-900">{s.email}</td>
									<td className="px-4 py-3 text-sm text-gray-500">{s.name ?? "-"}</td>
									<td className="px-4 py-3 text-sm text-gray-500">{s.gemeente ?? "-"}</td>
									<td className="px-4 py-3 text-sm">
										<span
											className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
												s.status === "active"
													? "bg-green-50 text-green-700"
													: "bg-gray-100 text-gray-500"
											}`}
										>
											{s.status === "active" ? "Actief" : "Afgemeld"}
										</span>
									</td>
									<td className="px-4 py-3 text-sm text-gray-500">
										{s.createdAt ? new Date(s.createdAt).toLocaleDateString("nl-NL") : "-"}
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
