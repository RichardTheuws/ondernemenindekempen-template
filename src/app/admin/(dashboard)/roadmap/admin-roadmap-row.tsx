"use client";

import {
	ROADMAP_STATUSES,
	type RoadmapItem,
	type RoadmapStatus,
	STATUS_LABELS,
} from "@/lib/roadmap/types";
import { useState } from "react";

interface Props {
	item: RoadmapItem;
	pillarLabel: string;
	statusLabel: string;
}

/**
 * One row of the admin roadmap table. The status dropdown PATCHes
 * /api/admin/roadmap/[id] which the API agent owns — we simply fire and
 * re-render.
 */
export default function AdminRoadmapRow({ item, pillarLabel }: Props) {
	const [status, setStatus] = useState<RoadmapStatus>(item.status);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function onChange(next: RoadmapStatus) {
		setSaving(true);
		setError(null);
		const previous = status;
		setStatus(next);
		try {
			const res = await fetch(`/api/admin/roadmap/${item.id}`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status: next }),
			});
			if (!res.ok) throw new Error("save failed");
		} catch {
			setStatus(previous);
			setError("Opslaan mislukt");
		} finally {
			setSaving(false);
		}
	}

	return (
		<tr>
			<td className="px-4 py-3 text-gray-900 text-sm">
				<div className="font-medium">{item.title}</div>
				<div className="text-gray-500 text-xs">{item.slug}</div>
			</td>
			<td className="px-4 py-3 text-gray-600 text-sm">{pillarLabel}</td>
			<td className="px-4 py-3 text-sm">
				<select
					value={status}
					onChange={(e) => onChange(e.target.value as RoadmapStatus)}
					disabled={saving}
					className="rounded-md border border-gray-200 px-2 py-1 text-sm"
				>
					{ROADMAP_STATUSES.map((s) => (
						<option key={s} value={s}>
							{STATUS_LABELS[s]}
						</option>
					))}
				</select>
				{error ? <span className="ml-2 text-red-600 text-xs">{error}</span> : null}
			</td>
			<td className="px-4 py-3 text-right text-gray-700 text-sm">{item.voteCount}</td>
			<td className="px-4 py-3 text-right text-sm">
				<a
					href={`/api/admin/roadmap/${item.id}/responses.csv`}
					className="text-[#0C7ABF] hover:underline"
				>
					Export
				</a>
			</td>
		</tr>
	);
}
