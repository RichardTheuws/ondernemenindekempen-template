import type { RoadmapItem, RoadmapListResponse } from "@/lib/roadmap/types";
import { PILLAR_LABELS, STATUS_LABELS } from "@/lib/roadmap/types";
import { headers } from "next/headers";
import Link from "next/link";
import AdminRoadmapRow from "./admin-roadmap-row";

async function fetchAdminRoadmap(): Promise<RoadmapListResponse> {
	try {
		const h = await headers();
		const host = h.get("host") ?? "www.ondernemenindekempen.nl";
		const proto = host.startsWith("localhost") ? "http" : "https";
		const cookie = h.get("cookie") ?? "";
		const res = await fetch(`${proto}://${host}/api/admin/roadmap`, {
			cache: "no-store",
			// Forward the admin session cookie so the API route can authorise.
			headers: { cookie },
		});
		if (!res.ok) throw new Error(`status ${res.status}`);
		return (await res.json()) as RoadmapListResponse;
	} catch {
		return { items: [] as RoadmapItem[], totalVotes: 0 };
	}
}

export default async function AdminRoadmapPage() {
	const data = await fetchAdminRoadmap();

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="font-bold text-2xl text-gray-900">Roadmap</h1>
				<Link
					href="/admin/roadmap/nieuw"
					className="rounded-md bg-[#0C7ABF] px-4 py-2 font-medium text-sm text-white hover:bg-[#0a6aa3]"
				>
					Nieuw item
				</Link>
			</div>

			<p className="text-gray-600 text-sm">
				{data.items.length} items — {data.totalVotes} stemmen totaal.
			</p>

			<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200">
					<thead className="bg-gray-50">
						<tr>
							<th className="px-4 py-3 text-left font-medium text-gray-500 text-xs uppercase">
								Titel
							</th>
							<th className="px-4 py-3 text-left font-medium text-gray-500 text-xs uppercase">
								Pijler
							</th>
							<th className="px-4 py-3 text-left font-medium text-gray-500 text-xs uppercase">
								Status
							</th>
							<th className="px-4 py-3 text-right font-medium text-gray-500 text-xs uppercase">
								Stemmen
							</th>
							<th className="px-4 py-3 text-right font-medium text-gray-500 text-xs uppercase">
								Acties
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{data.items.map((item) => (
							<AdminRoadmapRow
								key={item.id}
								item={item}
								pillarLabel={PILLAR_LABELS[item.pillar]}
								statusLabel={STATUS_LABELS[item.status]}
							/>
						))}
					</tbody>
				</table>
				{data.items.length === 0 ? (
					<p className="p-6 text-center text-gray-500 text-sm">
						Nog geen roadmap-items. De API-agent levert data zodra /api/admin/roadmap live is.
					</p>
				) : null}
			</div>
		</div>
	);
}
