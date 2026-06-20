import { trackPageView } from "@/lib/analytics";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ReplyForm } from "./reply-form";

export const metadata: Metadata = {
	title: "Gesprek",
	robots: { index: false, follow: false },
};

interface ConversationRow {
	id: number;
	subject: string;
	participant_one: number;
	participant_two: number;
	is_admin_thread: number;
	last_message_at: number;
	status: string;
}

interface MessageRow {
	id: number;
	conversation_id: number;
	sender_id: number;
	body: string;
	read_at: number | null;
	created_at: number;
}

interface ProfileNameRow {
	id: number;
	name: string;
}

interface PageProps {
	params: Promise<{ id: string }>;
}

function formatMessageTime(epoch: number): string {
	const date = new Date(epoch * 1000);
	const now = new Date();
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const yesterday = new Date(today.getTime() - 86400000);
	const messageDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());

	const time = date.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });

	if (messageDate.getTime() === today.getTime()) {
		return `vandaag ${time}`;
	}
	if (messageDate.getTime() === yesterday.getTime()) {
		return `gisteren ${time}`;
	}
	return `${date.toLocaleDateString("nl-NL", { day: "numeric", month: "short" })} ${time}`;
}

export default async function ConversationDetailPage({ params }: PageProps) {
	const user = await validateProfileSession();
	if (!user) redirect("/profiel/login");

	const { id } = await params;
	const conversationId = Number.parseInt(id, 10);
	if (Number.isNaN(conversationId)) notFound();

	await trackPageView(`/profiel/berichten/${id}`);

	// Get conversation and verify user is a participant
	const conversation = sqlite
		.prepare("SELECT * FROM conversations WHERE id = ?")
		.get(conversationId) as ConversationRow | undefined;

	if (!conversation) notFound();
	if (conversation.participant_one !== user.id && conversation.participant_two !== user.id) {
		notFound();
	}

	// Determine other participant
	const otherId =
		conversation.participant_one === user.id
			? conversation.participant_two
			: conversation.participant_one;

	let otherName = "Richard - OidK";
	if (otherId !== 0) {
		const profile = sqlite
			.prepare("SELECT id, name FROM profile_users WHERE id = ?")
			.get(otherId) as ProfileNameRow | undefined;
		otherName = profile?.name ?? "Onbekend";
	}

	// Mark unread messages as read
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			"UPDATE conversation_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL",
		)
		.run(now, conversationId, user.id);

	// Get all messages
	const messages = sqlite
		.prepare(
			"SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC",
		)
		.all(conversationId) as MessageRow[];

	// Collect all unique sender IDs for name lookup
	const senderIds = new Set<number>();
	for (const msg of messages) {
		senderIds.add(msg.sender_id);
	}
	const senderNames = new Map<number, string>();
	senderNames.set(0, "Richard - OidK");
	senderNames.set(user.id, user.name);
	if (otherId !== 0) {
		senderNames.set(otherId, otherName);
	}

	return (
		<div>
			{/* Header */}
			<div className="mb-6">
				<Link
					href="/profiel/berichten"
					className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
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
				<h1 className="mt-2 text-2xl font-bold text-gray-900">{conversation.subject}</h1>
				<p className="mt-1 text-sm text-gray-500">
					Gesprek met <span className="font-medium text-gray-700">{otherName}</span>
				</p>
			</div>

			{/* Messages thread */}
			<div className="mb-6 space-y-4">
				{messages.map((msg) => {
					const isOwn = msg.sender_id === user.id;
					const senderName = senderNames.get(msg.sender_id) ?? "Onbekend";

					return (
						<div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
							<div
								className={`max-w-[85%] sm:max-w-[70%] ${
									isOwn
										? "rounded-2xl rounded-br-md bg-[#0C7ABF] px-4 py-3 text-white"
										: "rounded-2xl rounded-bl-md border border-gray-200 bg-white px-4 py-3 text-gray-900"
								}`}
							>
								<div
									className={`mb-1 flex items-center gap-2 text-xs ${isOwn ? "text-white/70" : "text-gray-400"}`}
								>
									<span className="font-medium">{senderName}</span>
									<span>{formatMessageTime(msg.created_at)}</span>
								</div>
								<p className="whitespace-pre-line text-sm">{msg.body}</p>
							</div>
						</div>
					);
				})}

				{messages.length === 0 && (
					<div className="rounded-xl bg-white p-6 text-center shadow-sm">
						<p className="text-sm text-gray-500">
							Nog geen berichten in dit gesprek. Stuur het eerste bericht.
						</p>
					</div>
				)}
			</div>

			{/* Reply form */}
			<ReplyForm conversationId={conversationId} />
		</div>
	);
}
