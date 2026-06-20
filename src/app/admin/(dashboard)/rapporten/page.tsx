import { sqlite } from "@/lib/db";
import { getEntityNames, getEntitySlugs } from "@/lib/entity-utils";
import type { Metadata } from "next";
import Link from "next/link";
import { ReportActions } from "./report-actions-client";

export const metadata: Metadata = {
	title: "Rapporten \u2014 Admin",
};

type StatusFilter = "alle" | "open" | "in_progress" | "resolved" | "dismissed";

interface ReportRow {
	id: number;
	entity_type: string;
	entity_id: number;
	reason: string;
	description: string | null;
	reporter_email: string | null;
	reporter_ip: string;
	status: string;
	admin_notes: string | null;
	telegram_msg_id: number | null;
	resolved_at: number | null;
	created_at: number;
}

const REASON_LABELS: Record<string, string> = {
	incorrect_data: "Rectificatie (AVG art. 16)",
	objection: "Bezwaar tegen vermelding (AVG art. 21)",
	closed: "Bedrijf bestaat niet meer",
	incorrect: "Holding/stichting (niet publiek)",
	spam: "Spam of misbruik",
	other: "Overig",
};

const STATUS_LABELS: Record<string, string> = {
	open: "Open",
	in_progress: "In behandeling",
	resolved: "Afgehandeld",
	dismissed: "Afgewezen",
};

const STATUS_COLORS: Record<string, string> = {
	open: "bg-yellow-100 text-yellow-800",
	in_progress: "bg-blue-100 text-blue-800",
	resolved: "bg-emerald-100 text-emerald-800",
	dismissed: "bg-gray-100 text-gray-600",
};

const ENTITY_TYPE_LABELS: Record<string, string> = {
	business: "Bedrijf",
	association: "Vereniging",
	gemeente: "Gemeente",
};

function getReports(statusFilter: StatusFilter): ReportRow[] {
	if (statusFilter === "alle") {
		return sqlite
			.prepare("SELECT * FROM business_reports ORDER BY created_at DESC")
			.all() as ReportRow[];
	}
	return sqlite
		.prepare("SELECT * FROM business_reports WHERE status = ? ORDER BY created_at DESC")
		.all(statusFilter) as ReportRow[];
}

function getPublicUrl(entityType: string, slug: string | undefined): string | null {
	if (!slug) return null;
	if (entityType === "business") return `/bedrijvengids/${slug}`;
	if (entityType === "association") return `/ondernemersverenigingen#${slug}`;
	if (entityType === "gemeente") return `/regio/${slug}`;
	return null;
}

function getAdminUrl(entityType: string, entityId: number): string | null {
	if (entityType === "business") return `/admin/bedrijven/${entityId}/bewerken`;
	if (entityType === "association") return "/admin/verenigingen";
	if (entityType === "gemeente") return "/admin/gemeenten-beheer";
	return null;
}

export default async function RapportenPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string }>;
}) {
	const params = await searchParams;
	const statusFilter = (params.status ?? "alle") as StatusFilter;

	const reports = getReports(statusFilter);

	// Batch lookup all entity names and slugs
	const entityItems = reports.map((r) => ({ entityType: r.entity_type, entityId: r.entity_id }));
	const entityNameMap = getEntityNames(entityItems);
	const entitySlugMap = getEntitySlugs(entityItems);

	const filters: { value: StatusFilter; label: string }[] = [
		{ value: "alle", label: "Alle" },
		{ value: "open", label: "Open" },
		{ value: "in_progress", label: "In behandeling" },
		{ value: "resolved", label: "Afgehandeld" },
		{ value: "dismissed", label: "Afgewezen" },
	];

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Rapporten</h1>
				<span className="text-sm text-gray-500">{reports.length} resultaten</span>
			</div>

			{/* Filter tabs */}
			<div className="flex gap-2">
				{filters.map((f) => (
					<Link
						key={f.value}
						href={f.value === "alle" ? "/admin/rapporten" : `/admin/rapporten?status=${f.value}`}
						className={`rounded-md px-3 py-1.5 text-sm font-medium ${
							statusFilter === f.value
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						{f.label}
					</Link>
				))}
			</div>

			{reports.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen rapporten gevonden</p>
				</div>
			) : (
				<div className="space-y-3">
					{reports.map((report) => {
						const entityKey = `${report.entity_type}:${report.entity_id}`;
						const entityName =
							entityNameMap.get(entityKey) ?? `${report.entity_type} #${report.entity_id}`;
						const entitySlug = entitySlugMap.get(entityKey);
						const publicUrl = getPublicUrl(report.entity_type, entitySlug);
						const adminUrl = getAdminUrl(report.entity_type, report.entity_id);
						const createdDate = new Date(report.created_at * 1000);

						return (
							<div
								key={report.id}
								className="overflow-hidden rounded-lg border border-gray-200 bg-white"
							>
								<div className="px-4 py-3">
									{/* Header row */}
									<div className="flex flex-wrap items-start justify-between gap-2">
										<div className="min-w-0 flex-1">
											<div className="flex items-center gap-2">
												{publicUrl ? (
													<a
														href={publicUrl}
														target="_blank"
														rel="noopener noreferrer"
														className="text-sm font-medium text-gray-900 hover:underline"
													>
														{entityName}
													</a>
												) : (
													<span className="text-sm font-medium text-gray-900">{entityName}</span>
												)}
												<span className="text-xs text-gray-400">
													{ENTITY_TYPE_LABELS[report.entity_type] ?? report.entity_type}
												</span>
											</div>
											<div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
												<span>{REASON_LABELS[report.reason] ?? report.reason}</span>
												<span>
													{createdDate.toLocaleDateString("nl-NL", {
														day: "numeric",
														month: "short",
														year: "numeric",
														hour: "2-digit",
														minute: "2-digit",
													})}
												</span>
												{report.reporter_email && (
													<a
														href={`mailto:${report.reporter_email}`}
														className="text-gray-600 hover:text-gray-900 hover:underline"
													>
														{report.reporter_email}
													</a>
												)}
											</div>
										</div>
										<span
											className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
												STATUS_COLORS[report.status] ?? "bg-gray-100 text-gray-600"
											}`}
										>
											{STATUS_LABELS[report.status] ?? report.status}
										</span>
									</div>

									{/* Description */}
									{report.description && (
										<p className="mt-2 text-sm text-gray-600">{report.description}</p>
									)}

									{/* Admin notes display (if any, shown as preview) */}
									{report.admin_notes && (
										<p className="mt-2 text-xs italic text-gray-400">
											Notitie: {report.admin_notes}
										</p>
									)}

									{/* Inline actions */}
									<ReportActions
										reportId={report.id}
										currentStatus={report.status}
										currentNotes={report.admin_notes}
										reason={report.reason}
										entityType={report.entity_type}
										entityId={report.entity_id}
										publicUrl={publicUrl}
										adminUrl={adminUrl}
									/>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
