import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CitationForm } from "../form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Citation — Admin",
};

interface CitationRow {
	id: number;
	platform_name: string;
	platform_url: string | null;
	submission_url: string | null;
	submission_method: string;
	submitted_data: string | null;
	status: string;
	submitted_at: number | null;
	accepted_at: number | null;
	live_at: number | null;
	resulting_backlink_id: number | null;
	notes: string | null;
	created_at: number;
	updated_at: number;
}

function toDate(epoch: number | null): string {
	if (!epoch) return "";
	return new Date(epoch * 1000).toISOString().slice(0, 10);
}

export default async function CitationDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) notFound();

	const row = sqlite.prepare("SELECT * FROM outreach_citations WHERE id = ?").get(id) as
		| CitationRow
		| undefined;
	if (!row) notFound();

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3 text-sm">
				<Link href="/admin/outreach" className="text-gray-500 hover:text-gray-700">
					Outreach
				</Link>
				<span className="text-gray-300">/</span>
				<Link href="/admin/outreach/citations" className="text-gray-500 hover:text-gray-700">
					Citations
				</Link>
				<span className="text-gray-300">/</span>
				<span className="font-medium text-gray-900">{row.platform_name}</span>
			</div>

			<CitationForm
				id={row.id}
				initial={{
					platformName: row.platform_name,
					platformUrl: row.platform_url ?? "",
					submissionUrl: row.submission_url ?? "",
					submissionMethod: row.submission_method,
					submittedData: row.submitted_data ?? "",
					status: row.status,
					submittedAt: toDate(row.submitted_at),
					acceptedAt: toDate(row.accepted_at),
					liveAt: toDate(row.live_at),
					resultingBacklinkId: row.resulting_backlink_id?.toString() ?? "",
					notes: row.notes ?? "",
				}}
			/>

			<div className="rounded-lg border border-gray-200 bg-white p-4 text-xs text-gray-500">
				<div>Aangemaakt: {new Date(row.created_at * 1000).toLocaleString("nl-NL")}</div>
				<div>Laatst bijgewerkt: {new Date(row.updated_at * 1000).toLocaleString("nl-NL")}</div>
			</div>
		</div>
	);
}
