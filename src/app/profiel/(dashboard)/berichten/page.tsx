import { trackPageView } from "@/lib/analytics";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteConversationButton } from "./delete-conversation-button";

export const metadata: Metadata = {
	title: "Berichten",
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

interface LastMessageRow {
	body: string;
	sender_id: number;
}

interface UnreadCountRow {
	count: number;
}

interface ProfileNameRow {
	id: number;
	name: string;
}

function formatTimestamp(epoch: number): string {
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

export default async function BerichtenPage() {
	const user = await validateProfileSession();
	if (!user) redirect("/profiel/login");

	await trackPageView("/profiel/berichten");

	const conversations = sqlite
		.prepare(
			"SELECT * FROM conversations WHERE (participant_one = ? OR participant_two = ?) AND status = 'active' ORDER BY last_message_at DESC",
		)
		.all(user.id, user.id) as ConversationRow[];

	// Collect other participant IDs (skip 0 = admin)
	const otherIds = new Set<number>();
	for (const conv of conversations) {
		const otherId = conv.participant_one === user.id ? conv.participant_two : conv.participant_one;
		if (otherId !== 0) otherIds.add(otherId);
	}

	// Batch lookup profile names
	const profileNames = new Map<number, string>();
	profileNames.set(0, "Richard - OidK");
	if (otherIds.size > 0) {
		const placeholders = [...otherIds].map(() => "?").join(",");
		const rows = sqlite
			.prepare(`SELECT id, name FROM profile_users WHERE id IN (${placeholders})`)
			.all(...otherIds) as ProfileNameRow[];
		for (const row of rows) {
			profileNames.set(row.id, row.name);
		}
	}

	// Get last message + unread count per conversation
	const conversationData = conversations.map((conv) => {
		const otherId = conv.participant_one === user.id ? conv.participant_two : conv.participant_one;
		const otherName = profileNames.get(otherId) ?? "Onbekend";

		const lastMessage = sqlite
			.prepare(
				"SELECT body, sender_id FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1",
			)
			.get(conv.id) as LastMessageRow | undefined;

		const unreadRow = sqlite
			.prepare(
				"SELECT COUNT(*) as count FROM conversation_messages WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL",
			)
			.get(conv.id, user.id) as UnreadCountRow;

		const preview = lastMessage
			? lastMessage.body.length > 80
				? `${lastMessage.body.slice(0, 80)}...`
				: lastMessage.body
			: "";

		return {
			id: conv.id,
			subject: conv.subject,
			otherName,
			preview,
			timestamp: formatTimestamp(conv.last_message_at),
			unreadCount: unreadRow.count,
		};
	});

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="text-2xl font-bold text-gray-900">Berichten</h1>
					<p className="mt-1 text-sm text-gray-500">
						Bekijk en beheer je gesprekken met andere ondernemers.
					</p>
				</div>
				<Link
					href="/profiel/berichten/nieuw"
					className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50"
				>
					<svg
						className="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
						aria-hidden="true"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
					</svg>
					Nieuw bericht
				</Link>
			</div>

			{conversationData.length === 0 ? (
				<div className="mt-8 rounded-xl bg-white p-8 text-center shadow-sm">
					<svg
						aria-hidden="true"
						className="mx-auto h-12 w-12 text-gray-300"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M8.625 9.75a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 0 1 .778-.332 48.294 48.294 0 0 0 5.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
						/>
					</svg>
					<h2 className="mt-4 text-lg font-semibold text-gray-900">Geen berichten</h2>
					<p className="mt-2 text-sm text-gray-500">
						Zodra je berichten ontvangt van andere ondernemers of van Ondernemen in de Kempen,
						verschijnen ze hier.
					</p>
					<Link
						href="/profiel/berichten/nieuw?admin=true"
						className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0A6AA8]"
					>
						<svg
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
							aria-hidden="true"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="M8.625 9.75a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 0 1 .778-.332 48.294 48.294 0 0 0 5.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
							/>
						</svg>
						Contact opnemen met OidK
					</Link>
				</div>
			) : (
				<div className="mt-6 space-y-2">
					{conversationData.map((conv) => (
						<div
							key={conv.id}
							className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition-colors hover:bg-gray-50"
						>
							{/* Clickable area */}
							<Link
								href={`/profiel/berichten/${conv.id}`}
								className="flex min-w-0 flex-1 items-center gap-4"
							>
								{/* Avatar */}
								<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold text-gray-600">
									{conv.otherName.charAt(0).toUpperCase()}
								</div>

								{/* Content */}
								<div className="min-w-0 flex-1">
									<div className="flex items-center justify-between gap-2">
										<h2
											className={`truncate text-sm ${conv.unreadCount > 0 ? "font-bold text-gray-900" : "font-medium text-gray-900"}`}
										>
											{conv.subject}
										</h2>
										<span className="shrink-0 text-xs text-gray-400">{conv.timestamp}</span>
									</div>
									<div className="flex items-center justify-between gap-2">
										<p className="truncate text-sm text-gray-500">
											<span className="font-medium text-gray-600">{conv.otherName}</span>
											{conv.preview ? ` — ${conv.preview}` : ""}
										</p>
										{conv.unreadCount > 0 && (
											<span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#0C7ABF] px-1.5 text-xs font-bold text-white">
												{conv.unreadCount}
											</span>
										)}
									</div>
								</div>
							</Link>

							{/* Delete button */}
							<DeleteConversationButton conversationId={conv.id} />
						</div>
					))}
				</div>
			)}
		</div>
	);
}
