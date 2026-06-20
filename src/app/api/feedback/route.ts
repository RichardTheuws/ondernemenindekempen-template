import { sqlite } from "@/lib/db";
import { escapeHtml, sendTelegram } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

const BASE_URL = "https://www.ondernemenindekempen.nl";

const VALID_TYPES = ["bug", "suggestie", "vraag"] as const;
type FeedbackType = (typeof VALID_TYPES)[number];

const TYPE_LABELS: Record<FeedbackType, string> = {
	bug: "Bug",
	suggestie: "Suggestie",
	vraag: "Vraag",
};

export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

	// Rate limit: 5 requests per hour per IP
	const { success } = rateLimit(`feedback:${ip}`, 5, 60 * 60 * 1000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel feedback ingediend. Probeer het over een uur opnieuw." },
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

		// Honeypot check — silently reject spam bots
		if (body.honeypot) {
			return NextResponse.json({ success: true }, { status: 201 });
		}

		// Validate type
		if (!body.type || !VALID_TYPES.includes(body.type)) {
			return NextResponse.json(
				{ error: "Ongeldig feedbacktype. Kies bug, suggestie of vraag." },
				{ status: 400 },
			);
		}
		const type = body.type as FeedbackType;

		// Validate description
		if (
			!body.description ||
			typeof body.description !== "string" ||
			body.description.length === 0
		) {
			return NextResponse.json({ error: "Beschrijving is verplicht." }, { status: 400 });
		}
		if (body.description.length > 2000) {
			return NextResponse.json(
				{ error: "Beschrijving mag maximaal 2000 tekens bevatten." },
				{ status: 400 },
			);
		}
		const description = body.description.slice(0, 5000);

		// Validate email if provided
		let reporterEmail: string | null = null;
		if (
			body.reporterEmail &&
			typeof body.reporterEmail === "string" &&
			body.reporterEmail.length > 0
		) {
			if (body.reporterEmail.length > 254) {
				return NextResponse.json(
					{ error: "E-mailadres mag maximaal 254 tekens bevatten." },
					{ status: 400 },
				);
			}
			if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.reporterEmail)) {
				return NextResponse.json({ error: "Ongeldig e-mailadres." }, { status: 400 });
			}
			reporterEmail = body.reporterEmail.toLowerCase();
		}

		const pageUrl = typeof body.pageUrl === "string" ? body.pageUrl.slice(0, 2000) : null;
		const userAgent =
			typeof body.userAgent === "string" ? body.userAgent.trim().slice(0, 500) : null;
		const now = Math.floor(Date.now() / 1000);

		// Insert into feedback table
		const result = sqlite
			.prepare(
				`INSERT INTO feedback (type, description, reporter_email, page_url, user_agent, reporter_ip, status, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, 'open', ?)`,
			)
			.run(type, description, reporterEmail, pageUrl, userAgent, ip, now);

		const feedbackId = result.lastInsertRowid;

		// Send Telegram notification
		const truncatedDesc =
			description.length > 500 ? `${description.slice(0, 500)}...` : description;
		const telegramMessage = [
			`<b>Feedback (${escapeHtml(TYPE_LABELS[type])}):</b>`,
			"",
			escapeHtml(truncatedDesc),
			"",
			`<b>Pagina:</b> ${pageUrl ? escapeHtml(pageUrl) : "onbekend"}`,
			`<b>E-mail:</b> ${reporterEmail ? escapeHtml(reporterEmail) : "niet opgegeven"}`,
		].join("\n");

		const msgId = await sendTelegram(telegramMessage, {
			inline_keyboard: [
				[
					{ text: "Archiveren", callback_data: `feedback_archive:${feedbackId}` },
					{ text: "Bekijk in admin", url: `${BASE_URL}/admin/feedback` },
				],
			],
		});

		// Store Telegram message_id in the feedback row
		if (msgId) {
			sqlite
				.prepare("UPDATE feedback SET telegram_msg_id = ? WHERE id = ?")
				.run(msgId, Number(feedbackId));
		}

		return NextResponse.json({ success: true }, { status: 201 });
	} catch (error) {
		console.error("Feedback submission error:", error);
		return NextResponse.json(
			{ error: "Er ging iets mis bij het verwerken van je feedback." },
			{ status: 500 },
		);
	}
}
