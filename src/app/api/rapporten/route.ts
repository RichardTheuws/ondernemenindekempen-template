import { sqlite } from "@/lib/db";
import { getEntityName } from "@/lib/entity-utils";
import { sendTelegram } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

const VALID_ENTITY_TYPES = ["business", "association", "gemeente"] as const;
const VALID_REASONS = [
	"incorrect_data",
	"objection",
	"closed",
	"incorrect",
	"spam",
	"other",
] as const;

const REASON_LABELS: Record<string, string> = {
	incorrect_data: "Rectificatie (AVG art. 16)",
	objection: "Bezwaar tegen vermelding (AVG art. 21)",
	closed: "Bedrijf bestaat niet meer",
	incorrect: "Holding/stichting (niet publiek)",
	spam: "Spam of misbruik",
	other: "Overig",
};

const ENTITY_TYPE_LABELS: Record<string, string> = {
	business: "Bedrijf",
	association: "Vereniging",
	gemeente: "Gemeente",
};

const ENTITY_TABLES: Record<string, string> = {
	business: "businesses",
	association: "associations",
	gemeente: "gemeenten",
};

function isValidEmail(email: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`report:${ip}`, 3, 3_600_000); // 3 per hour
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel rapportages. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	try {
		const body = await request.json();

		// Trim all string inputs
		for (const key of Object.keys(body)) {
			if (typeof body[key] === "string") {
				body[key] = body[key].trim();
			}
		}

		// Honeypot check — silently accept
		if (body.honeypot) {
			return NextResponse.json({ success: true }, { status: 201 });
		}

		const { entityType, entityId, reason, description, reporterEmail } = body;

		// Validate entityType
		if (!entityType || !VALID_ENTITY_TYPES.includes(entityType)) {
			return NextResponse.json({ error: "Ongeldig entiteitstype" }, { status: 400 });
		}

		// Validate entityId
		if (!entityId || typeof entityId !== "number" || entityId < 1) {
			return NextResponse.json({ error: "Ongeldig entiteits-ID" }, { status: 400 });
		}

		// Validate reason
		if (!reason || !VALID_REASONS.includes(reason)) {
			return NextResponse.json({ error: "Ongeldige reden" }, { status: 400 });
		}

		// Description required if reason is 'other', max 1000 chars
		if (
			reason === "other" &&
			(!description || typeof description !== "string" || description.length === 0)
		) {
			return NextResponse.json({ error: "Toelichting is verplicht bij 'Overig'" }, { status: 400 });
		}

		if (description && typeof description === "string" && description.length > 1000) {
			return NextResponse.json(
				{ error: "Toelichting mag maximaal 1000 tekens bevatten" },
				{ status: 400 },
			);
		}

		// Validate email format and length if provided
		if (reporterEmail && typeof reporterEmail === "string" && reporterEmail.length > 0) {
			if (reporterEmail.length > 254) {
				return NextResponse.json(
					{ error: "E-mailadres mag maximaal 254 tekens bevatten" },
					{ status: 400 },
				);
			}
			if (!isValidEmail(reporterEmail)) {
				return NextResponse.json({ error: "Ongeldig e-mailadres" }, { status: 400 });
			}
		}

		// Verify entity exists
		const table = ENTITY_TABLES[entityType];
		const entity = sqlite.prepare(`SELECT id FROM ${table} WHERE id = ?`).get(entityId) as
			| { id: number }
			| undefined;

		if (!entity) {
			return NextResponse.json({ error: "Entiteit niet gevonden" }, { status: 404 });
		}

		// Insert the report
		const now = Math.floor(Date.now() / 1000);
		const result = sqlite
			.prepare(
				`INSERT INTO business_reports (entity_type, entity_id, reason, description, reporter_email, reporter_ip, status, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
			)
			.run(
				entityType,
				entityId,
				reason,
				description?.trim() || null,
				reporterEmail?.trim() || null,
				ip,
				now,
			);

		const reportId = result.lastInsertRowid;

		// Build entity name for Telegram notification
		const entityName = getEntityName(entityType, entityId);

		const escapeHtml = (text: string): string =>
			text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

		const message = [
			`<b>Rapportage: ${escapeHtml(entityName)}</b>`,
			"",
			`<b>Reden:</b> ${REASON_LABELS[reason] ?? reason}`,
			`<b>Type:</b> ${ENTITY_TYPE_LABELS[entityType] ?? entityType}`,
			`<b>Toelichting:</b> ${description ? escapeHtml(description.trim().slice(0, 500)) : "\u2014"}`,
			`<b>E-mail:</b> ${reporterEmail ? escapeHtml(reporterEmail.trim()) : "niet opgegeven"}`,
		].join("\n");

		const telegramMsgId = await sendTelegram(message, {
			inline_keyboard: [
				[
					{ text: "In behandeling", callback_data: `report_progress:${reportId}` },
					{ text: "Archiveren", callback_data: `report_archive:${reportId}` },
				],
				[
					{
						text: "Bekijk in admin",
						url: "https://www.ondernemenindekempen.nl/admin/rapporten",
					},
				],
			],
		});

		// Store telegram message_id
		if (telegramMsgId) {
			sqlite
				.prepare("UPDATE business_reports SET telegram_msg_id = ? WHERE id = ?")
				.run(telegramMsgId, reportId);
		}

		return NextResponse.json({ success: true }, { status: 201 });
	} catch {
		return NextResponse.json({ error: "Er ging iets mis. Probeer het opnieuw." }, { status: 500 });
	}
}
