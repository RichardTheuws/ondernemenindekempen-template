import { sendTelegram } from "@/lib/notifications";
import { EMAIL_FROM, getTransporter } from "./transport";

/**
 * Send an email via SMTP. Logs to console on failure.
 * Returns true if sent, false if not configured or on error.
 */
export async function sendEmail(
	to: string,
	subject: string,
	html: string,
	options?: { listUnsubscribe?: string; from?: string },
): Promise<boolean> {
	const transport = getTransporter();
	if (!transport) {
		console.warn("SMTP not configured (SMTP_HOST/USER/PASS missing), skipping email");
		await sendTelegram("⚠️ Email verzending mislukt: SMTP niet geconfigureerd");
		return false;
	}

	try {
		const headers: Record<string, string> = {};
		if (options?.listUnsubscribe) {
			headers["List-Unsubscribe"] = `<${options.listUnsubscribe}>`;
			headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
		}

		await transport.sendMail({
			from: options?.from ?? EMAIL_FROM,
			to,
			subject,
			html,
			headers,
		});
		return true;
	} catch (err) {
		console.error("[EMAIL] Send failed:", err);
		return false;
	}
}
