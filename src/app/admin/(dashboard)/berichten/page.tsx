import { db, sqlite } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { getEntityNames, getEntitySlugs } from "@/lib/entity-utils";
import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import type { FeedbackItem } from "../feedback/feedback-client";
import {
	BerichtenClient,
	type EntityConversation,
	type SerializedConversation,
	type SerializedMessage,
	type SerializedReport,
} from "./berichten-client";

export const metadata: Metadata = {
	title: "Berichten — Admin",
};

interface ConversationRow {
	id: number;
	subject: string;
	participant_one: number;
	participant_two: number;
	is_admin_thread: number;
	last_message_at: number;
	status: string;
	last_message: string | null;
	last_sender_id: number | null;
	unread_count: number;
}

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

export default function BerichtenPage() {
	// --- Conversations ---
	const conversationRows = sqlite
		.prepare(
			`SELECT
				c.id,
				c.subject,
				c.participant_one,
				c.participant_two,
				c.is_admin_thread,
				c.last_message_at,
				c.status,
				(SELECT body FROM conversation_messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
				(SELECT sender_id FROM conversation_messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_sender_id,
				(SELECT COUNT(*) FROM conversation_messages WHERE conversation_id = c.id AND sender_id != 0 AND read_at IS NULL) as unread_count
			FROM conversations c
			ORDER BY c.last_message_at DESC`,
		)
		.all() as ConversationRow[];

	const userIds = new Set<number>();
	for (const c of conversationRows) {
		if (c.participant_one !== 0) userIds.add(c.participant_one);
		if (c.participant_two !== 0) userIds.add(c.participant_two);
	}

	const nameMap = new Map<number, string>();
	nameMap.set(0, "Richard - OidK");
	if (userIds.size > 0) {
		const placeholders = [...userIds].map(() => "?").join(",");
		const rows = sqlite
			.prepare(`SELECT id, name FROM profile_users WHERE id IN (${placeholders})`)
			.all(...userIds) as Array<{ id: number; name: string }>;
		for (const row of rows) {
			nameMap.set(row.id, row.name);
		}
	}

	const serializedConversations: SerializedConversation[] = conversationRows.map((c) => {
		const otherUserId = c.participant_one !== 0 ? c.participant_one : c.participant_two;
		return {
			id: c.id,
			subject: c.subject,
			otherName: nameMap.get(otherUserId) ?? "Onbekend",
			otherUserId,
			isAdminThread: c.is_admin_thread === 1,
			lastMessage: c.last_message ? c.last_message.slice(0, 100) : null,
			lastSenderName:
				c.last_sender_id !== null ? (nameMap.get(c.last_sender_id) ?? "Onbekend") : null,
			unreadCount: c.unread_count,
			lastMessageAt: c.last_message_at,
			status: c.status,
		};
	});

	// --- Entity messages ---
	const allMessages = db.select().from(messages).orderBy(desc(messages.createdAt)).all();

	const serialized: SerializedMessage[] = allMessages.map((msg) => ({
		id: msg.id,
		entityType: msg.entityType,
		entityId: msg.entityId,
		claimId: msg.claimId,
		direction: msg.direction,
		subject: msg.subject,
		body: msg.body,
		templateId: msg.templateId,
		whatsappSent: msg.whatsappSent,
		emailSent: msg.emailSent,
		senderEmail: msg.senderEmail,
		htmlBody: msg.htmlBody,
		readAt: msg.readAt ? msg.readAt.toISOString() : null,
		createdBy: msg.createdBy,
		createdAt: msg.createdAt.toISOString(),
	}));

	const linkedMessages = allMessages.filter((msg) => msg.entityId > 0);
	const uniqueEntities = new Map<string, { entityType: string; entityId: number }>();
	for (const msg of linkedMessages) {
		const key = `${msg.entityType}:${msg.entityId}`;
		if (!uniqueEntities.has(key)) {
			uniqueEntities.set(key, { entityType: msg.entityType, entityId: msg.entityId });
		}
	}
	const entityNameMap =
		uniqueEntities.size > 0
			? getEntityNames([...uniqueEntities.values()])
			: new Map<string, string>();

	const grouped = new Map<string, EntityConversation>();
	for (const msg of linkedMessages) {
		const key = `${msg.entityType}-${msg.entityId}`;
		if (!grouped.has(key)) {
			grouped.set(key, {
				entityType: msg.entityType,
				entityId: msg.entityId,
				entityName:
					entityNameMap.get(`${msg.entityType}:${msg.entityId}`) ??
					`${msg.entityType} #${msg.entityId}`,
				messageCount: 1,
				hasUnread: !msg.readAt && msg.direction === "incoming",
			});
		} else {
			const g = grouped.get(key);
			if (!g) continue;
			g.messageCount += 1;
			if (!msg.readAt && msg.direction === "incoming") {
				g.hasUnread = true;
			}
		}
	}
	const entityConversations = Array.from(grouped.values());

	// --- Feedback ---
	const feedbackItems = sqlite
		.prepare("SELECT * FROM feedback ORDER BY created_at DESC")
		.all() as FeedbackItem[];

	// --- Rapporten ---
	const reportRows = sqlite
		.prepare("SELECT * FROM business_reports ORDER BY created_at DESC")
		.all() as ReportRow[];

	const reportEntities = reportRows.map((r) => ({
		entityType: r.entity_type,
		entityId: r.entity_id,
	}));
	const reportNameMap = reportEntities.length > 0 ? getEntityNames(reportEntities) : new Map();
	const reportSlugMap = reportEntities.length > 0 ? getEntitySlugs(reportEntities) : new Map();

	const serializedReports: SerializedReport[] = reportRows.map((r) => {
		const entityKey = `${r.entity_type}:${r.entity_id}`;
		const slug = reportSlugMap.get(entityKey);
		return {
			id: r.id,
			entityType: r.entity_type,
			entityId: r.entity_id,
			entityName: reportNameMap.get(entityKey) ?? `${r.entity_type} #${r.entity_id}`,
			reason: r.reason,
			description: r.description,
			reporterEmail: r.reporter_email,
			status: r.status,
			adminNotes: r.admin_notes,
			createdAt: r.created_at,
			publicUrl: getPublicUrl(r.entity_type, slug),
			adminUrl: getAdminUrl(r.entity_type, r.entity_id),
		};
	});

	return (
		<BerichtenClient
			conversations={serializedConversations}
			messages={serialized}
			entityConversations={entityConversations}
			feedbackItems={feedbackItems}
			reports={serializedReports}
		/>
	);
}
