"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type FeedbackItem, FeedbackTable } from "../feedback/feedback-client";
import { ReportActions } from "../rapporten/report-actions-client";
import {
	archiveConversation,
	deleteMessage,
	markAsRead,
	markAsUnread,
	replyToMessage,
	replyToReport,
} from "./berichten-actions";

// --- Types ---

export type SerializedMessage = {
	id: number;
	entityType: string;
	entityId: number;
	claimId: number | null;
	direction: string;
	subject: string | null;
	body: string;
	templateId: string | null;
	whatsappSent: boolean;
	emailSent: boolean;
	senderEmail: string | null;
	htmlBody: string | null;
	readAt: string | null;
	createdBy: number | null;
	createdAt: string;
};

export type EntityConversation = {
	entityType: string;
	entityId: number;
	entityName: string;
	messageCount: number;
	hasUnread: boolean;
};

export type SerializedConversation = {
	id: number;
	subject: string;
	otherName: string;
	otherUserId: number;
	isAdminThread: boolean;
	lastMessage: string | null;
	lastSenderName: string | null;
	unreadCount: number;
	lastMessageAt: number;
	status: string;
};

export type SerializedReport = {
	id: number;
	entityType: string;
	entityId: number;
	entityName: string;
	reason: string;
	description: string | null;
	reporterEmail: string | null;
	status: string;
	adminNotes: string | null;
	createdAt: number;
	publicUrl: string | null;
	adminUrl: string | null;
};

type TopTab = "gesprekken" | "emails" | "feedback" | "rapporten";
type FilterTab = "alle" | "ongelezen" | "gearchiveerd";

// --- Constants ---

const ENTITY_TYPE_LABELS: Record<string, string> = {
	business: "Bedrijf",
	association: "Vereniging",
	gemeente: "Gemeente",
};

const DIRECTION_LABELS: Record<string, string> = {
	incoming: "Inkomend",
	outgoing: "Uitgaand",
	internal: "Intern",
};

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

// --- Helpers ---

function formatConversationTime(epoch: number): string {
	const date = new Date(epoch * 1000);
	const now = new Date();
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const yesterday = new Date(today.getTime() - 86400000);
	const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

	if (messageDate.getTime() === today.getTime()) {
		return `vandaag ${date.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}`;
	}
	if (messageDate.getTime() === yesterday.getTime()) {
		return "gisteren";
	}
	return date.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}

// --- MessageCard ---

function MessageCard({ message }: { message: SerializedMessage }) {
	const router = useRouter();
	const [expanded, setExpanded] = useState(false);
	const [showReply, setShowReply] = useState(false);
	const [replyBody, setReplyBody] = useState("");
	const [replying, setReplying] = useState(false);
	const [replySuccess, setReplySuccess] = useState(false);
	const [replyError, setReplyError] = useState<string | null>(null);
	const [loading, setLoading] = useState<string | null>(null);
	const [confirmDelete, setConfirmDelete] = useState(false);

	// Alleen inkomende mail kan "ongelezen" zijn — een uitgaande (door ons
	// verzonden) mail is per definitie al afgehandeld, nooit een inbox-actie.
	const isUnread = !message.readAt && message.direction === "incoming";
	const date = new Date(message.createdAt).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

	async function handleToggleRead(e: React.MouseEvent) {
		e.stopPropagation();
		setLoading("read");
		try {
			if (isUnread) {
				await markAsRead(message.id);
			} else {
				await markAsUnread(message.id);
			}
			router.refresh();
		} catch {
			// Error handling
		} finally {
			setLoading(null);
		}
	}

	async function handleDelete(e: React.MouseEvent) {
		e.stopPropagation();
		if (!confirmDelete) {
			setConfirmDelete(true);
			return;
		}
		setLoading("delete");
		try {
			await deleteMessage(message.id);
			router.refresh();
		} catch {
			// Error handling
		} finally {
			setLoading(null);
			setConfirmDelete(false);
		}
	}

	function handleCancelDelete(e: React.MouseEvent) {
		e.stopPropagation();
		setConfirmDelete(false);
	}

	return (
		<div
			className={`overflow-hidden rounded-lg border transition-colors ${
				isUnread ? "border-blue-200 bg-blue-50/50" : "border-gray-200 bg-white"
			}`}
		>
			{/* biome-ignore lint/a11y/useKeyWithClickEvents: admin-only message expand/collapse */}
			<div
				className="flex cursor-pointer items-start gap-3 px-4 py-3"
				onClick={() => setExpanded(!expanded)}
			>
				<div className="flex shrink-0 items-center pt-1.5">
					{isUnread ? (
						<span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
					) : (
						<span className="inline-block h-2.5 w-2.5" />
					)}
				</div>
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-2">
						<span className="text-sm font-medium text-gray-900">
							{message.direction === "outgoing"
								? "Richard - OidK"
								: (message.senderEmail ?? "Onbekend")}
						</span>
						<span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
							{DIRECTION_LABELS[message.direction] ?? message.direction}
						</span>
						{message.direction === "outgoing" && (
							<span
								className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
									message.emailSent ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
								}`}
								title={message.emailSent ? "E-mail succesvol verzonden" : "E-mail niet verzonden"}
							>
								{message.emailSent ? "Verzonden" : "Niet verzonden"}
							</span>
						)}
						{message.direction === "outgoing" && message.senderEmail && (
							<span className="text-xs text-gray-400">&rarr; {message.senderEmail}</span>
						)}
					</div>
					<p className="mt-0.5 truncate text-sm text-gray-600">
						{message.subject ?? message.body.slice(0, 80)}
					</p>
				</div>
				<span className="shrink-0 text-xs text-gray-500">{date}</span>
			</div>

			<div className="flex items-center gap-1 border-t border-gray-100 px-4 py-2">
				{message.senderEmail && (
					<button
						type="button"
						onClick={(e) => {
							e.stopPropagation();
							setShowReply(!showReply);
						}}
						className="rounded border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
					>
						{showReply ? "Annuleer" : "Beantwoord"}
					</button>
				)}
				<button
					type="button"
					disabled={loading !== null}
					onClick={handleToggleRead}
					className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
				>
					{loading === "read" ? "..." : isUnread ? "Archiveer" : "Ongelezen"}
				</button>
				{confirmDelete ? (
					<>
						<button
							type="button"
							disabled={loading !== null}
							onClick={handleDelete}
							className="rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs text-red-700 hover:bg-red-100 disabled:opacity-50"
						>
							{loading === "delete" ? "..." : "Bevestig verwijderen"}
						</button>
						<button
							type="button"
							onClick={handleCancelDelete}
							className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50"
						>
							Annuleer
						</button>
					</>
				) : (
					<button
						type="button"
						disabled={loading !== null}
						onClick={handleDelete}
						className="rounded border border-gray-300 px-2 py-0.5 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
					>
						Verwijder
					</button>
				)}
			</div>

			{/* Inline reply form */}
			{showReply && (
				/* biome-ignore lint/a11y/useKeyWithClickEvents: admin-only stopPropagation wrapper */
				<div className="border-t border-gray-200 px-4 py-3" onClick={(e) => e.stopPropagation()}>
					{replySuccess ? (
						<p className="text-sm font-medium text-green-700">
							Reactie verzonden naar {message.senderEmail}
						</p>
					) : (
						<div className="space-y-2">
							<p className="text-xs text-gray-500">
								Antwoord naar <span className="font-medium">{message.senderEmail}</span>
							</p>
							{replyError && <p className="text-xs text-red-600">{replyError}</p>}
							<textarea
								value={replyBody}
								onChange={(e) => setReplyBody(e.target.value)}
								placeholder="Typ je reactie..."
								rows={3}
								maxLength={5000}
								className="w-full resize-y rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
							/>
							<button
								type="button"
								disabled={replying || !replyBody.trim()}
								onClick={async () => {
									setReplying(true);
									setReplyError(null);
									const result = await replyToMessage(message.id, replyBody);
									if (result.error) {
										setReplyError(result.error);
									} else {
										setReplySuccess(true);
										router.refresh();
									}
									setReplying(false);
								}}
								className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
							>
								{replying ? "Verzenden..." : "Verstuur reactie"}
							</button>
						</div>
					)}
				</div>
			)}

			{expanded && (
				<div className="space-y-4 border-t border-gray-200 px-4 py-4">
					<div>
						<h4 className="mb-1 text-xs font-semibold uppercase text-gray-500">Bericht</h4>
						<p className="whitespace-pre-wrap text-sm text-gray-700">{message.body}</p>
					</div>
					{message.htmlBody && (
						<div>
							<h4 className="mb-1 text-xs font-semibold uppercase text-gray-500">HTML e-mail</h4>
							<div
								className="prose prose-sm max-w-none rounded-md border border-gray-200 bg-white p-3 text-sm"
								dangerouslySetInnerHTML={{ __html: message.htmlBody }}
							/>
						</div>
					)}
					<div>
						<h4 className="mb-1 text-xs font-semibold uppercase text-gray-500">Details</h4>
						<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
							<div>
								<span className="text-xs font-medium text-gray-500">Afzender: </span>
								<span className="break-all text-xs text-gray-700">
									{message.senderEmail ?? "onbekend"}
								</span>
							</div>
							<div>
								<span className="text-xs font-medium text-gray-500">Richting: </span>
								<span className="text-xs text-gray-700">
									{DIRECTION_LABELS[message.direction] ?? message.direction}
								</span>
							</div>
							<div>
								<span className="text-xs font-medium text-gray-500">E-mail verzonden: </span>
								<span className="text-xs text-gray-700">{message.emailSent ? "Ja" : "Nee"}</span>
							</div>
							<div>
								<span className="text-xs font-medium text-gray-500">Entiteit: </span>
								<span className="text-xs text-gray-700">
									{ENTITY_TYPE_LABELS[message.entityType] ?? message.entityType} #{message.entityId}
								</span>
							</div>
							{message.claimId && (
								<div>
									<span className="text-xs font-medium text-gray-500">Claim ID: </span>
									<span className="text-xs text-gray-700">{message.claimId}</span>
								</div>
							)}
							<div>
								<span className="text-xs font-medium text-gray-500">Aangemaakt: </span>
								<span className="text-xs text-gray-700">
									{new Date(message.createdAt).toLocaleString("nl-NL")}
								</span>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

// --- ReportCard ---

function ReportCard({ report }: { report: SerializedReport }) {
	const router = useRouter();
	const [showReply, setShowReply] = useState(false);
	const [replyBody, setReplyBody] = useState("");
	const [replying, setReplying] = useState(false);
	const [replySuccess, setReplySuccess] = useState(false);
	const [replyError, setReplyError] = useState<string | null>(null);

	const createdDate = new Date(report.createdAt * 1000).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

	return (
		<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
			<div className="px-4 py-3">
				<div className="flex flex-wrap items-start justify-between gap-2">
					<div className="min-w-0 flex-1">
						<div className="flex items-center gap-2">
							{report.publicUrl ? (
								<a
									href={report.publicUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="text-sm font-medium text-gray-900 hover:underline"
								>
									{report.entityName}
								</a>
							) : (
								<span className="text-sm font-medium text-gray-900">{report.entityName}</span>
							)}
							<span className="text-xs text-gray-400">
								{ENTITY_TYPE_LABELS[report.entityType] ?? report.entityType}
							</span>
						</div>
						<div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
							<span>{REASON_LABELS[report.reason] ?? report.reason}</span>
							<span>{createdDate}</span>
							{report.reporterEmail && (
								<a
									href={`mailto:${report.reporterEmail}`}
									className="text-gray-600 hover:text-gray-900 hover:underline"
								>
									{report.reporterEmail}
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

				{report.description && <p className="mt-2 text-sm text-gray-600">{report.description}</p>}

				{report.adminNotes && (
					<p className="mt-2 text-xs italic text-gray-400">Notitie: {report.adminNotes}</p>
				)}

				{/* Reply button + form */}
				{report.reporterEmail && (
					<div className="mt-3 border-t border-gray-100 pt-3">
						{replySuccess ? (
							<p className="text-sm font-medium text-green-700">
								Reactie verzonden naar {report.reporterEmail}
							</p>
						) : showReply ? (
							<div className="space-y-2">
								<p className="text-xs text-gray-500">
									Antwoord naar <span className="font-medium">{report.reporterEmail}</span>
								</p>
								{replyError && <p className="text-xs text-red-600">{replyError}</p>}
								<textarea
									value={replyBody}
									onChange={(e) => setReplyBody(e.target.value)}
									placeholder="Typ je reactie..."
									rows={3}
									maxLength={5000}
									className="w-full resize-y rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
								/>
								<div className="flex gap-2">
									<button
										type="button"
										disabled={replying || !replyBody.trim()}
										onClick={async () => {
											setReplying(true);
											setReplyError(null);
											const result = await replyToReport(report.id, replyBody);
											if (result.error) {
												setReplyError(result.error);
											} else {
												setReplySuccess(true);
												router.refresh();
											}
											setReplying(false);
										}}
										className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
									>
										{replying ? "Verzenden..." : "Verstuur reactie"}
									</button>
									<button
										type="button"
										onClick={() => setShowReply(false)}
										className="rounded border border-gray-300 px-3 py-1 text-xs text-gray-600 hover:bg-gray-50"
									>
										Annuleer
									</button>
								</div>
							</div>
						) : (
							<button
								type="button"
								onClick={() => setShowReply(true)}
								className="rounded border border-blue-300 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
							>
								Beantwoord melder
							</button>
						)}
					</div>
				)}

				<ReportActions
					reportId={report.id}
					currentStatus={report.status}
					currentNotes={report.adminNotes}
					reason={report.reason}
					entityType={report.entityType}
					entityId={report.entityId}
					publicUrl={report.publicUrl}
					adminUrl={report.adminUrl}
				/>
			</div>
		</div>
	);
}

// --- Main ---

export function BerichtenClient({
	conversations,
	messages,
	entityConversations,
	feedbackItems,
	reports,
}: {
	conversations: SerializedConversation[];
	messages: SerializedMessage[];
	entityConversations: EntityConversation[];
	feedbackItems: FeedbackItem[];
	reports: SerializedReport[];
}) {
	const router = useRouter();
	const [topTab, setTopTab] = useState<TopTab>("gesprekken");
	const [convFilter, setConvFilter] = useState<"open" | "archief">("open");
	const [filter, setFilter] = useState<FilterTab>("ongelezen");
	const [reportFilter, setReportFilter] = useState<string>("open");
	const [archiving, setArchiving] = useState<number | null>(null);

	const totalConvUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
	const convArchived = conversations.filter((c) => c.unreadCount === 0).length;
	// "Open" = onbehandelde inkomende mail. Uitgaande mail telt nooit mee
	// (we hebben 'm verzonden), anders verschijnen verzonden replies als open.
	const unreadMsgCount = messages.filter((m) => !m.readAt && m.direction === "incoming").length;
	const totalMsgCount = messages.length;
	const openFeedback = feedbackItems.filter((f) => f.status === "open").length;
	const openReports = reports.filter((r) => r.status === "open").length;

	const filteredConversations =
		convFilter === "open"
			? conversations.filter((c) => c.unreadCount > 0)
			: conversations.filter((c) => c.unreadCount === 0);

	const filteredMessages = messages.filter((m) => {
		// Open = inkomende mail nog niet gelezen. Archief = al het andere
		// (gelezen inkomend + álle uitgaande, ongeacht read_at).
		if (filter === "ongelezen") return !m.readAt && m.direction === "incoming";
		if (filter === "gearchiveerd") return !!m.readAt || m.direction === "outgoing";
		return true;
	});

	const filteredReports =
		reportFilter === "alle" ? reports : reports.filter((r) => r.status === reportFilter);

	const msgFilters: { value: FilterTab; label: string }[] = [
		{ value: "ongelezen", label: `Open (${unreadMsgCount})` },
		{ value: "gearchiveerd", label: `Archief (${totalMsgCount - unreadMsgCount})` },
		{ value: "alle", label: `Alle (${totalMsgCount})` },
	];

	const reportFilters = [
		{ value: "open", label: "Open" },
		{ value: "in_progress", label: "In behandeling" },
		{ value: "resolved", label: "Afgehandeld" },
		{ value: "dismissed", label: "Afgewezen" },
		{ value: "alle", label: "Alle" },
	];

	async function handleArchiveConv(e: React.MouseEvent, conversationId: number) {
		e.preventDefault();
		e.stopPropagation();
		setArchiving(conversationId);
		try {
			await archiveConversation(conversationId);
			router.refresh();
		} catch {
			// Error
		} finally {
			setArchiving(null);
		}
	}

	const tabs: { value: TopTab; label: string; count: number; badge?: number }[] = [
		{
			value: "gesprekken",
			label: "Gesprekken",
			count: conversations.length,
			badge: totalConvUnread,
		},
		{ value: "emails", label: "E-mail", count: totalMsgCount, badge: unreadMsgCount },
		{ value: "feedback", label: "Feedback", count: feedbackItems.length, badge: openFeedback },
		{ value: "rapporten", label: "Rapporten", count: reports.length, badge: openReports },
	];

	return (
		<div className="space-y-6">
			<h1 className="text-2xl font-bold text-gray-900">Berichten</h1>

			{/* Top tabs */}
			<div className="flex gap-1 border-b border-gray-200">
				{tabs.map((tab) => (
					<button
						key={tab.value}
						type="button"
						onClick={() => setTopTab(tab.value)}
						className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
							topTab === tab.value ? "text-gray-900" : "text-gray-500 hover:text-gray-700"
						}`}
					>
						{tab.label} ({tab.count})
						{tab.badge !== undefined && tab.badge > 0 && (
							<span className="ml-1.5 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
								{tab.badge}
							</span>
						)}
						{topTab === tab.value && (
							<span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-900" />
						)}
					</button>
				))}
			</div>

			{/* === Gesprekken === */}
			{topTab === "gesprekken" && (
				<>
					<div className="flex gap-2">
						{(
							[
								{ value: "open", label: `Open (${totalConvUnread})` },
								{ value: "archief", label: `Archief (${convArchived})` },
							] as const
						).map((f) => (
							<button
								key={f.value}
								type="button"
								onClick={() => setConvFilter(f.value)}
								className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
									convFilter === f.value
										? "bg-gray-900 text-white"
										: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
								}`}
							>
								{f.label}
							</button>
						))}
					</div>

					{filteredConversations.length === 0 ? (
						<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
							<p className="text-gray-500">
								{convFilter === "open"
									? "Geen openstaande gesprekken"
									: "Geen gearchiveerde gesprekken"}
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredConversations.map((conv) => (
								<div
									key={conv.id}
									className={`flex items-center gap-4 rounded-lg border p-4 transition-colors hover:bg-gray-50 ${
										conv.unreadCount > 0
											? "border-blue-200 bg-blue-50/50"
											: "border-gray-200 bg-white"
									}`}
								>
									<Link
										href={`/admin/berichten/gesprekken/${conv.id}`}
										className="flex min-w-0 flex-1 items-center gap-4"
									>
										<div className="flex shrink-0 items-center">
											{conv.unreadCount > 0 ? (
												<span className="inline-block h-2.5 w-2.5 rounded-full bg-blue-500" />
											) : (
												<span className="inline-block h-2.5 w-2.5" />
											)}
										</div>
										<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-600">
											{conv.otherName.charAt(0).toUpperCase()}
										</div>
										<div className="min-w-0 flex-1">
											<div className="flex items-center justify-between gap-2">
												<h3
													className={`truncate text-sm ${conv.unreadCount > 0 ? "font-bold text-gray-900" : "font-medium text-gray-900"}`}
												>
													{conv.subject}
												</h3>
												<span className="shrink-0 text-xs text-gray-400">
													{formatConversationTime(conv.lastMessageAt)}
												</span>
											</div>
											<div className="flex items-center justify-between gap-2">
												<p className="truncate text-sm text-gray-500">
													<span className="font-medium text-gray-600">{conv.otherName}</span>
													{conv.lastMessage ? ` — ${conv.lastMessage}` : ""}
												</p>
												{conv.unreadCount > 0 && (
													<span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-blue-500 px-1.5 text-xs font-bold text-white">
														{conv.unreadCount}
													</span>
												)}
											</div>
										</div>
									</Link>
									{conv.unreadCount > 0 && (
										<button
											type="button"
											disabled={archiving === conv.id}
											onClick={(e) => handleArchiveConv(e, conv.id)}
											className="shrink-0 rounded border border-gray-300 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
											title="Markeer als gelezen"
										>
											{archiving === conv.id ? "..." : "Archiveer"}
										</button>
									)}
								</div>
							))}
						</div>
					)}
				</>
			)}

			{/* === E-mailberichten === */}
			{topTab === "emails" && (
				<>
					<div className="flex gap-2">
						{msgFilters.map((f) => (
							<button
								key={f.value}
								type="button"
								onClick={() => setFilter(f.value)}
								className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
									filter === f.value
										? "bg-gray-900 text-white"
										: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
								}`}
							>
								{f.label}
							</button>
						))}
					</div>

					{filteredMessages.length === 0 ? (
						<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
							<p className="text-gray-500">
								{filter === "ongelezen"
									? "Geen ongelezen berichten"
									: filter === "gearchiveerd"
										? "Geen gearchiveerde berichten"
										: "Geen berichten"}
							</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredMessages.map((msg) => (
								<MessageCard key={msg.id} message={msg} />
							))}
						</div>
					)}

					{entityConversations.length > 0 && (
						<div className="space-y-3">
							<h2 className="text-sm font-semibold text-gray-700">Entiteit-conversaties</h2>
							<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
								<table className="min-w-full divide-y divide-gray-200">
									<thead className="bg-gray-50">
										<tr>
											<th className="w-8 px-4 py-3" />
											<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
												Entiteit
											</th>
											<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
												Type
											</th>
											<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
												Berichten
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-gray-200">
										{entityConversations.map((c) => (
											<tr
												key={`${c.entityType}-${c.entityId}`}
												className={c.hasUnread ? "bg-gray-50" : ""}
											>
												<td className="px-4 py-3">
													{c.hasUnread && (
														<span className="inline-block h-2 w-2 rounded-full bg-blue-500" />
													)}
												</td>
												<td className="px-4 py-3 text-sm font-medium text-gray-900">
													<Link
														href={`/admin/berichten/${c.entityType}/${c.entityId}`}
														className="hover:underline"
													>
														{c.entityName}
													</Link>
												</td>
												<td className="px-4 py-3 text-sm text-gray-500">
													{ENTITY_TYPE_LABELS[c.entityType] ?? c.entityType}
												</td>
												<td className="px-4 py-3 text-right text-sm text-gray-500">
													{c.messageCount}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</div>
					)}
				</>
			)}

			{/* === Feedback === */}
			{topTab === "feedback" && <FeedbackTable items={feedbackItems} defaultStatusFilter="open" />}

			{/* === Rapporten === */}
			{topTab === "rapporten" && (
				<>
					<div className="flex gap-2">
						{reportFilters.map((f) => (
							<button
								key={f.value}
								type="button"
								onClick={() => setReportFilter(f.value)}
								className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
									reportFilter === f.value
										? "bg-gray-900 text-white"
										: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
								}`}
							>
								{f.label}
							</button>
						))}
					</div>

					<p className="text-sm text-gray-500">
						{filteredReports.length} van {reports.length} rapporten
					</p>

					{filteredReports.length === 0 ? (
						<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
							<p className="text-gray-500">Geen rapporten gevonden</p>
						</div>
					) : (
						<div className="space-y-3">
							{filteredReports.map((report) => (
								<ReportCard key={report.id} report={report} />
							))}
						</div>
					)}
				</>
			)}
		</div>
	);
}
