"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateFeedbackNotes, updateFeedbackStatus } from "./actions";
import { ReplyForm } from "./reply-form";

export type FeedbackItem = {
	id: number;
	type: string;
	description: string;
	reporter_email: string | null;
	page_url: string | null;
	user_agent: string | null;
	reporter_ip: string;
	status: string;
	admin_notes: string | null;
	created_at: number;
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
	bug: (
		<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
			<path
				fillRule="evenodd"
				d="M4.5 6a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zm9 0a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zM5.5 9a.5.5 0 00-.5.5v1A4.5 4.5 0 009.5 15h1a4.5 4.5 0 004.5-4.5v-1a.5.5 0 00-.5-.5h-9zM3 7.5a.5.5 0 01.5-.5H5a.5.5 0 010 1H3.5a.5.5 0 01-.5-.5zm12 0a.5.5 0 01.5-.5H17a.5.5 0 010 1h-1.5a.5.5 0 01-.5-.5zM4 13a.5.5 0 01.354-.854l1.06 1.06A.5.5 0 014.707 14L4 13.293V13zm12 0v.293l-.707.707a.5.5 0 01-.707-.707l1.06-1.06A.5.5 0 0116 13z"
				clipRule="evenodd"
			/>
		</svg>
	),
	suggestie: (
		<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
			<path d="M10 2a6 6 0 00-2 11.659V15a1 1 0 001 1h2a1 1 0 001-1v-1.341A6 6 0 0010 2zm-1 15a1 1 0 112 0H9z" />
		</svg>
	),
	vraag: (
		<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
			<path
				fillRule="evenodd"
				d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v.008a3.25 3.25 0 011.768 5.522l-.768.563V12a.75.75 0 01-1.5 0v-1a.75.75 0 01.3-.6l1.08-.79A1.75 1.75 0 0010.75 7.5v-.008A.75.75 0 0110 6.75V5zm0 10a1 1 0 100-2 1 1 0 000 2z"
				clipRule="evenodd"
			/>
		</svg>
	),
};

const TYPE_STYLES: Record<string, string> = {
	bug: "bg-red-100 text-red-700",
	suggestie: "bg-blue-100 text-blue-700",
	vraag: "bg-green-100 text-green-700",
};

const TYPE_LABELS: Record<string, string> = {
	bug: "Bug",
	suggestie: "Suggestie",
	vraag: "Vraag",
};

const STATUS_STYLES: Record<string, string> = {
	open: "bg-yellow-100 text-yellow-700",
	in_behandeling: "bg-blue-100 text-blue-700",
	afgehandeld: "bg-green-100 text-green-700",
};

const STATUS_LABELS: Record<string, string> = {
	open: "Open",
	in_behandeling: "In behandeling",
	afgehandeld: "Afgehandeld",
};

function FeedbackRow({ item }: { item: FeedbackItem }) {
	const router = useRouter();
	const [expanded, setExpanded] = useState(false);
	const [notes, setNotes] = useState(item.admin_notes ?? "");
	const [savingNotes, setSavingNotes] = useState(false);
	const [updatingStatus, setUpdatingStatus] = useState(false);

	async function handleStatusChange(status: string) {
		setUpdatingStatus(true);
		const result = await updateFeedbackStatus(item.id, status);
		setUpdatingStatus(false);
		if (result.error) {
			alert(result.error);
		} else {
			router.refresh();
		}
	}

	async function handleSaveNotes() {
		setSavingNotes(true);
		const result = await updateFeedbackNotes(item.id, notes);
		setSavingNotes(false);
		if (result.error) {
			alert(result.error);
		} else {
			router.refresh();
		}
	}

	const date = new Date(item.created_at * 1000).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

	return (
		<>
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: table row expand/collapse is an admin-only enhancement */}
			<tr
				className={`cursor-pointer hover:bg-gray-50 ${expanded ? "bg-gray-50" : ""}`}
				onClick={() => setExpanded(!expanded)}
			>
				<td className="px-4 py-3">
					<span
						className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${TYPE_STYLES[item.type] ?? "bg-gray-100 text-gray-700"}`}
					>
						{TYPE_ICONS[item.type]}
						{TYPE_LABELS[item.type] ?? item.type}
					</span>
				</td>
				<td className="px-4 py-3 text-sm text-gray-700 truncate max-w-xs">
					{item.description.slice(0, 100)}
					{item.description.length > 100 ? "..." : ""}
				</td>
				<td className="px-4 py-3">
					<span
						className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[item.status] ?? "bg-gray-100 text-gray-700"}`}
					>
						{STATUS_LABELS[item.status] ?? item.status}
					</span>
				</td>
				<td className="px-4 py-3 text-sm text-gray-500">
					{item.reporter_email ? (
						<a
							href={`mailto:${item.reporter_email}`}
							className="text-gray-600 hover:text-gray-900 hover:underline"
							onClick={(e) => e.stopPropagation()}
						>
							{item.reporter_email}
						</a>
					) : (
						"\u2014"
					)}
				</td>
				<td className="px-4 py-3 text-sm text-gray-500">{date}</td>
			</tr>
			{expanded && (
				<tr>
					<td colSpan={5} className="border-t border-gray-100 bg-gray-50 px-4 py-4">
						<div className="space-y-3">
							{/* Full description */}
							<div>
								<h4 className="mb-1 text-xs font-semibold uppercase text-gray-500">
									Volledige beschrijving
								</h4>
								<p className="whitespace-pre-wrap text-sm text-gray-700">{item.description}</p>
							</div>

							{/* Metadata */}
							<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
								<div>
									<span className="text-xs font-medium text-gray-500">Pagina: </span>
									{item.page_url ? (
										<a
											href={item.page_url}
											target="_blank"
											rel="noopener noreferrer"
											className="text-xs text-blue-600 hover:underline break-all"
											onClick={(e) => e.stopPropagation()}
										>
											{item.page_url}
										</a>
									) : (
										<span className="text-xs text-gray-700">onbekend</span>
									)}
								</div>
								<div>
									<span className="text-xs font-medium text-gray-500">IP: </span>
									<span className="text-xs text-gray-700">{item.reporter_ip}</span>
								</div>
								<div>
									<span className="text-xs font-medium text-gray-500">User agent: </span>
									<span className="text-xs text-gray-700 break-all">
										{item.user_agent ?? "onbekend"}
									</span>
								</div>
							</div>

							{/* Reply form */}
							{/* biome-ignore lint/a11y/useKeyWithClickEvents: stopPropagation wrapper for admin-only reply form */}
							<div onClick={(e) => e.stopPropagation()}>
								<ReplyForm
									feedbackId={item.id}
									reporterEmail={item.reporter_email}
									feedbackType={item.type}
								/>
							</div>

							{/* Status buttons */}
							<div className="flex items-center gap-2">
								<span className="text-xs font-medium text-gray-500">Status:</span>
								{["open", "in_behandeling", "afgehandeld"].map((s) => (
									<button
										key={s}
										type="button"
										disabled={updatingStatus || item.status === s}
										onClick={(e) => {
											e.stopPropagation();
											handleStatusChange(s);
										}}
										className={`rounded border px-2 py-0.5 text-xs transition-colors disabled:opacity-50 ${
											item.status === s
												? "border-gray-400 bg-gray-200 text-gray-700"
												: "border-gray-300 bg-white text-gray-600 hover:bg-gray-50"
										}`}
									>
										{STATUS_LABELS[s]}
									</button>
								))}
							</div>

							{/* Admin notes */}
							<div>
								<label
									htmlFor={`notes-${item.id}`}
									className="mb-1 block text-xs font-semibold uppercase text-gray-500"
								>
									Admin notities
								</label>
								<textarea
									id={`notes-${item.id}`}
									value={notes}
									onChange={(e) => setNotes(e.target.value)}
									onClick={(e) => e.stopPropagation()}
									onKeyDown={(e) => e.stopPropagation()}
									rows={2}
									placeholder="Voeg een notitie toe..."
									className="w-full resize-none rounded-md border border-gray-200 px-3 py-2 text-sm text-gray-700 placeholder:text-gray-400 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
								/>
								<button
									type="button"
									disabled={savingNotes}
									onClick={(e) => {
										e.stopPropagation();
										handleSaveNotes();
									}}
									className="mt-1 rounded border border-gray-300 px-3 py-1 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
								>
									{savingNotes ? "Opslaan..." : "Notitie opslaan"}
								</button>
							</div>
						</div>
					</td>
				</tr>
			)}
		</>
	);
}

export function FeedbackTable({
	items,
	defaultStatusFilter = "alle",
}: { items: FeedbackItem[]; defaultStatusFilter?: string }) {
	const [typeFilter, setTypeFilter] = useState<string>("alle");
	const [statusFilter, setStatusFilter] = useState<string>(defaultStatusFilter);

	const filtered = items.filter((item) => {
		if (typeFilter !== "alle" && item.type !== typeFilter) return false;
		if (statusFilter !== "alle" && item.status !== statusFilter) return false;
		return true;
	});

	return (
		<div className="space-y-4">
			{/* Filters */}
			<div className="flex flex-wrap items-center gap-4">
				<div className="flex items-center gap-2">
					<span className="text-sm font-medium text-gray-600">Type:</span>
					{["alle", "bug", "suggestie", "vraag"].map((t) => (
						<button
							key={t}
							type="button"
							onClick={() => setTypeFilter(t)}
							className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
								typeFilter === t
									? "border-gray-400 bg-gray-200 text-gray-800"
									: "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
							}`}
						>
							{t === "alle" ? "Alle" : (TYPE_LABELS[t] ?? t)}
						</button>
					))}
				</div>
				<div className="flex items-center gap-2">
					<span className="text-sm font-medium text-gray-600">Status:</span>
					{["alle", "open", "in_behandeling", "afgehandeld"].map((s) => (
						<button
							key={s}
							type="button"
							onClick={() => setStatusFilter(s)}
							className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
								statusFilter === s
									? "border-gray-400 bg-gray-200 text-gray-800"
									: "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
							}`}
						>
							{s === "alle" ? "Alle" : (STATUS_LABELS[s] ?? s)}
						</button>
					))}
				</div>
			</div>

			{/* Results count */}
			<p className="text-sm text-gray-500">
				{filtered.length} van {items.length} feedback items
			</p>

			{/* Table */}
			{filtered.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen feedback gevonden</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
					<table className="min-w-full divide-y divide-gray-200">
						<thead className="bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Type
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Beschrijving
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Status
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									E-mail
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Datum
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{filtered.map((item) => (
								<FeedbackRow key={item.id} item={item} />
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
