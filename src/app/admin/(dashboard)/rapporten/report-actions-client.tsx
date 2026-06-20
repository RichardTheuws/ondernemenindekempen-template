"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteEntity, setEntityDraft, updateReportNotes, updateReportStatus } from "./actions";

interface ReportActionsProps {
	reportId: number;
	currentStatus: string;
	currentNotes: string | null;
	reason: string;
	entityType: string;
	entityId: number;
	publicUrl: string | null;
	adminUrl: string | null;
}

const STATUS_OPTIONS = [
	{ value: "open", label: "Open" },
	{ value: "in_progress", label: "In behandeling" },
	{ value: "resolved", label: "Afgehandeld" },
	{ value: "dismissed", label: "Afgewezen" },
];

export function ReportActions({
	reportId,
	currentStatus,
	currentNotes,
	reason,
	entityType,
	entityId,
	publicUrl,
	adminUrl,
}: ReportActionsProps) {
	const router = useRouter();
	const [statusLoading, setStatusLoading] = useState(false);
	const [notes, setNotes] = useState(currentNotes ?? "");
	const [notesLoading, setNotesLoading] = useState(false);
	const [notesSaved, setNotesSaved] = useState(false);
	const [draftLoading, setDraftLoading] = useState(false);
	const [deleteConfirm, setDeleteConfirm] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);

	async function handleStatusChange(newStatus: string) {
		if (newStatus === currentStatus) return;
		setStatusLoading(true);
		const result = await updateReportStatus(reportId, newStatus);
		setStatusLoading(false);
		if (result.error) {
			alert(result.error);
		} else {
			router.refresh();
		}
	}

	async function handleSaveNotes() {
		setNotesLoading(true);
		setNotesSaved(false);
		const result = await updateReportNotes(reportId, notes);
		setNotesLoading(false);
		if (result.error) {
			alert(result.error);
		} else {
			setNotesSaved(true);
			setTimeout(() => setNotesSaved(false), 2000);
			router.refresh();
		}
	}

	async function handleSetDraft() {
		setDraftLoading(true);
		try {
			const result = await setEntityDraft(entityType, entityId, reportId);
			if (result.error) {
				alert(result.error);
			} else {
				router.refresh();
			}
		} catch {
			// Error handling
		} finally {
			setDraftLoading(false);
		}
	}

	async function handleDeleteEntity() {
		if (!deleteConfirm) {
			setDeleteConfirm(true);
			setTimeout(() => setDeleteConfirm(false), 5000);
			return;
		}
		setDeleteLoading(true);
		try {
			const result = await deleteEntity(entityType, entityId, reportId);
			if (result.error) {
				alert(result.error);
			} else {
				router.refresh();
			}
		} catch {
			// Error handling
		} finally {
			setDeleteLoading(false);
			setDeleteConfirm(false);
		}
	}

	return (
		<div className="mt-3 space-y-3 border-t border-gray-100 pt-3">
			{/* Entity actions */}
			<div className="flex flex-wrap items-center gap-2">
				{publicUrl && (
					<a
						href={publicUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
					>
						&#8599; Bekijk profiel
					</a>
				)}
				{adminUrl && (
					<a
						href={adminUrl}
						className="inline-flex items-center gap-1 rounded border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
					>
						&#9998; Bewerk
					</a>
				)}
				{(reason === "closed" || reason === "spam" || reason === "incorrect") && (
					<button
						type="button"
						onClick={handleSetDraft}
						disabled={draftLoading}
						className="rounded border border-yellow-200 bg-yellow-50 px-2 py-1 text-xs font-medium text-yellow-700 hover:bg-yellow-100 disabled:opacity-50"
					>
						{draftLoading ? "Archiveren..." : "Archiveren"}
					</button>
				)}
				{(reason === "closed" || reason === "spam") && (
					<button
						type="button"
						onClick={handleDeleteEntity}
						disabled={deleteLoading}
						className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
					>
						{deleteLoading
							? "Verwijderen..."
							: deleteConfirm
								? "Zeker weten?"
								: "Verwijder entiteit"}
					</button>
				)}
			</div>

			{/* Status selector */}
			<div className="flex items-center gap-2">
				<label htmlFor={`status-${reportId}`} className="text-xs font-medium text-gray-500">
					Status:
				</label>
				<select
					id={`status-${reportId}`}
					value={currentStatus}
					onChange={(e) => handleStatusChange(e.target.value)}
					disabled={statusLoading}
					className="rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF] disabled:opacity-50"
				>
					{STATUS_OPTIONS.map((opt) => (
						<option key={opt.value} value={opt.value}>
							{opt.label}
						</option>
					))}
				</select>
				{statusLoading && <span className="text-xs text-gray-400">Opslaan...</span>}
			</div>

			{/* Admin notes */}
			<div>
				<label
					htmlFor={`notes-${reportId}`}
					className="mb-1 block text-xs font-medium text-gray-500"
				>
					Notities:
				</label>
				<textarea
					id={`notes-${reportId}`}
					value={notes}
					onChange={(e) => setNotes(e.target.value)}
					placeholder="Interne notities..."
					rows={2}
					className="w-full rounded border border-gray-300 px-2 py-1 text-xs text-gray-700 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
				/>
				<div className="mt-1 flex items-center gap-2">
					<button
						type="button"
						onClick={handleSaveNotes}
						disabled={notesLoading}
						className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
					>
						{notesLoading ? "Opslaan..." : "Opslaan"}
					</button>
					{notesSaved && <span className="text-xs text-emerald-600">Opgeslagen</span>}
				</div>
			</div>
		</div>
	);
}
