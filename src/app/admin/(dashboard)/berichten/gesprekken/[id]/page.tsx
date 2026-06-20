import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdminReplyForm } from "./admin-reply-form";

export const metadata: Metadata = {
	title: "Gesprek — Admin",
	robots: { index: false, follow: false },
};

interface ConversationRow {
	id: number;
	subject: string;
	participant_one: number;
	participant_two: number;
	is_admin_thread: number;
	status: string;
	created_at: number;
}

interface MessageRow {
	id: number;
	sender_id: number;
	body: string;
	read_at: number | null;
	created_at: number;
}

interface ProfileNameRow {
	id: number;
	name: string;
}

function formatTimestamp(epoch: number): string {
	return new Date(epoch * 1000).toLocaleString("nl-NL", {
		day: "numeric",
		month: "short",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export default async function AdminConversationDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const admin = await validateSession();
	if (!admin) redirect("/admin/login");

	const { id } = await params;
	const conversationId = Number(id);
	if (Number.isNaN(conversationId)) notFound();

	const conversation = sqlite
		.prepare("SELECT * FROM conversations WHERE id = ?")
		.get(conversationId) as ConversationRow | undefined;
	if (!conversation) notFound();

	// Mark all user messages as read
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			"UPDATE conversation_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != 0 AND read_at IS NULL",
		)
		.run(now, conversationId);

	// Fetch all messages
	const messageRows = sqlite
		.prepare(
			"SELECT id, sender_id, body, read_at, created_at FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC",
		)
		.all(conversationId) as MessageRow[];

	// Resolve participant names
	const userIds = new Set<number>();
	userIds.add(conversation.participant_one);
	userIds.add(conversation.participant_two);
	for (const msg of messageRows) {
		if (msg.sender_id !== 0) userIds.add(msg.sender_id);
	}
	userIds.delete(0);

	const nameMap = new Map<number, string>();
	nameMap.set(0, "Richard - OidK");
	if (userIds.size > 0) {
		const placeholders = [...userIds].map(() => "?").join(",");
		const rows = sqlite
			.prepare(`SELECT id, name FROM profile_users WHERE id IN (${placeholders})`)
			.all(...userIds) as ProfileNameRow[];
		for (const row of rows) {
			nameMap.set(row.id, row.name);
		}
	}

	const otherUserId =
		conversation.participant_one !== 0
			? conversation.participant_one
			: conversation.participant_two;
	const otherName = nameMap.get(otherUserId) ?? "Onbekend";

	return (
		<div className="mx-auto max-w-3xl">
			{/* Header */}
			<div className="mb-6">
				<Link
					href="/admin/berichten"
					className="mb-2 inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
				>
					<svg
						className="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
						aria-hidden="true"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
					</svg>
					Terug naar berichten
				</Link>
				<h1 className="text-xl font-bold text-gray-900">{conversation.subject}</h1>
				<p className="mt-1 text-sm text-gray-500">Gesprek met {otherName}</p>
			</div>

			{/* Messages */}
			<div className="space-y-4 rounded-t-xl border border-b-0 border-gray-200 bg-gray-50 p-4">
				{messageRows.length === 0 ? (
					<p className="py-8 text-center text-sm text-gray-500">Geen berichten</p>
				) : (
					messageRows.map((msg) => {
						const isAdmin = msg.sender_id === 0;
						const senderName = nameMap.get(msg.sender_id) ?? "Onbekend";
						return (
							<div key={msg.id} className={`flex ${isAdmin ? "justify-end" : "justify-start"}`}>
								<div
									className={`max-w-[75%] rounded-xl px-4 py-3 ${
										isAdmin
											? "bg-[#0C7ABF] text-white"
											: "border border-gray-200 bg-white text-gray-900"
									}`}
								>
									<div className="mb-1 flex items-center gap-2">
										<span
											className={`text-xs font-medium ${isAdmin ? "text-blue-100" : "text-gray-500"}`}
										>
											{senderName}
										</span>
										<span className={`text-xs ${isAdmin ? "text-blue-200" : "text-gray-400"}`}>
											{formatTimestamp(msg.created_at)}
										</span>
									</div>
									<p className="whitespace-pre-wrap text-sm">{msg.body}</p>
								</div>
							</div>
						);
					})
				)}
			</div>

			{/* Reply form */}
			<div className="rounded-b-xl border border-gray-200">
				<AdminReplyForm conversationId={conversationId} />
			</div>
		</div>
	);
}
