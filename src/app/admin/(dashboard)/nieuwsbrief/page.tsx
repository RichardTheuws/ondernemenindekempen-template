import { sqlite } from "@/lib/db";
import Link from "next/link";
import { generateWeeklyDraft } from "./actions";

type Campaign = {
	id: number;
	subject: string;
	status: string;
	total_recipients: number;
	sent_count: number;
	failed_count: number;
	created_at: number;
	completed_at: number | null;
};

const statusLabels: Record<string, string> = {
	draft: "Concept",
	sending: "Wordt verstuurd",
	sent: "Verstuurd",
	failed: "Mislukt",
};

const statusColors: Record<string, string> = {
	draft: "bg-gray-100 text-gray-700",
	sending: "bg-yellow-100 text-yellow-700",
	sent: "bg-green-100 text-green-700",
	failed: "bg-red-100 text-red-700",
};

export default function NieuwsbriefPage() {
	const campaigns = sqlite
		.prepare("SELECT * FROM newsletter_campaigns ORDER BY created_at DESC")
		.all() as Campaign[];

	const subscriberCount = sqlite
		.prepare("SELECT COUNT(*) as count FROM subscribers WHERE status = 'active'")
		.get() as { count: number };

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div>
					<h1 className="text-2xl font-bold text-gray-900">Nieuwsbrief</h1>
					<p className="mt-1 text-sm text-gray-500">{subscriberCount.count} actieve abonnees</p>
				</div>
				<div className="flex items-center gap-2">
					<form action={generateWeeklyDraft}>
						<button
							type="submit"
							className="rounded-lg border border-[#0C7ABF] px-4 py-2 text-sm font-medium text-[#0C7ABF] hover:bg-[#E0F2FE]"
						>
							Genereer weekconcept
						</button>
					</form>
					<Link
						href="/admin/nieuwsbrief/nieuw"
						className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Nieuwe nieuwsbrief
					</Link>
				</div>
			</div>

			{campaigns.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Nog geen nieuwsbrieven verstuurd</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
					<table className="min-w-full divide-y divide-gray-200">
						<thead className="bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Onderwerp
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Status
								</th>
								<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
									Verzonden
								</th>
								<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
									Mislukt
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Datum
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{campaigns.map((c) => (
								<tr key={c.id}>
									<td className="px-4 py-3 text-sm font-medium text-gray-900">
										<Link href={`/admin/nieuwsbrief/${c.id}`} className="hover:underline">
											{c.subject}
										</Link>
									</td>
									<td className="px-4 py-3">
										<span
											className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusColors[c.status] ?? "bg-gray-100 text-gray-700"}`}
										>
											{statusLabels[c.status] ?? c.status}
										</span>
									</td>
									<td className="px-4 py-3 text-right text-sm text-gray-500">
										{c.sent_count}/{c.total_recipients}
									</td>
									<td className="px-4 py-3 text-right text-sm text-gray-500">{c.failed_count}</td>
									<td className="px-4 py-3 text-sm text-gray-500">
										{new Date(c.created_at * 1000).toLocaleDateString("nl-NL")}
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
