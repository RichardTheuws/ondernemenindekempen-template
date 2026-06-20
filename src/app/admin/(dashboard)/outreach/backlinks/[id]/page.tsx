import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BacklinkForm } from "../form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Backlink — Admin",
};

interface BacklinkRow {
	id: number;
	kind: string;
	campaign: string | null;
	source_draft_id: number | null;
	platform_name: string;
	backlink_url: string;
	target_url: string | null;
	anchor_text: string | null;
	rel_attribute: string;
	placed_at: number | null;
	verified_at: number | null;
	status: string;
	performance_notes: string | null;
	notes: string | null;
	created_at: number;
	updated_at: number;
}

export default async function BacklinkDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) notFound();

	const row = sqlite.prepare("SELECT * FROM outreach_backlinks WHERE id = ?").get(id) as
		| BacklinkRow
		| undefined;
	if (!row) notFound();

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3 text-sm">
				<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
					Outreach
				</Link>
				<span className="text-gray-300">/</span>
				<Link href="/admin/outreach/backlinks" className="text-gray-500 hover:text-gray-700">
					Backlinks
				</Link>
				<span className="text-gray-300">/</span>
				<span className="font-medium text-gray-900">{row.platform_name}</span>
			</div>

			<BacklinkForm
				id={row.id}
				initial={{
					kind: row.kind,
					campaign: row.campaign ?? "",
					sourceDraftId: row.source_draft_id?.toString() ?? "",
					platformName: row.platform_name,
					backlinkUrl: row.backlink_url,
					targetUrl: row.target_url ?? "",
					anchorText: row.anchor_text ?? "",
					relAttribute: row.rel_attribute,
					placedAt: row.placed_at ? new Date(row.placed_at * 1000).toISOString().slice(0, 10) : "",
					status: row.status,
					performanceNotes: row.performance_notes ?? "",
					notes: row.notes ?? "",
				}}
			/>

			<div className="rounded-lg border border-gray-200 bg-white p-4 text-xs text-gray-500">
				<div>Aangemaakt: {new Date(row.created_at * 1000).toLocaleString("nl-NL")}</div>
				<div>Laatst bijgewerkt: {new Date(row.updated_at * 1000).toLocaleString("nl-NL")}</div>
				{row.verified_at && (
					<div>Laatst geverifieerd: {new Date(row.verified_at * 1000).toLocaleString("nl-NL")}</div>
				)}
			</div>
		</div>
	);
}
