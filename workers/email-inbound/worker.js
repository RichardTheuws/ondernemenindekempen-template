/**
 * Cloudflare Email Worker — forwards inbound emails to the OIDK webhook.
 *
 * Setup:
 * 1. `cd workers/email-inbound`
 * 2. `npx wrangler deploy worker.js --name oidk-email-inbound`
 * 3. Set secret: `npx wrangler secret put WEBHOOK_SECRET`
 * 4. In Cloudflare dashboard → Email Routing → Routes, configure one of:
 *    a) Specifieke aliassen (huidige setup):
 *       - info@ondernemenindekempen.nl     → Worker: oidk-email-inbound
 *       - content@ondernemenindekempen.nl  → Worker: oidk-email-inbound
 *       - privacy@ondernemenindekempen.nl  → Worker: oidk-email-inbound
 *         (verplicht vanwege privacy-beleid /privacy — TODO: activeren)
 *    b) Catch-all (aanbevolen — werkt voor elk toekomstig alias zonder extra config):
 *       - Rule: "Catch-all address" → Action: Send to Worker → oidk-email-inbound
 *       Dit vangt info@, privacy@, abuse@, dpo@, etc. in één configuratie.
 */

import PostalMime from "postal-mime";

const WEBHOOK_URL = "https://www.ondernemenindekempen.nl/api/email/inbound";

async function hmacSign(secret, data) {
	const key = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
	return Array.from(new Uint8Array(sig))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

export default {
	async email(message, env) {
		const rawEmail = await new Response(message.raw).arrayBuffer();
		const parser = new PostalMime();
		const parsed = await parser.parse(rawEmail);

		const payload = JSON.stringify({
			from: message.from,
			to: message.to,
			subject: parsed.subject || "(geen onderwerp)",
			text: parsed.text || "",
			html: parsed.html || "",
		});

		const signature = await hmacSign(env.WEBHOOK_SECRET, payload);

		await fetch(WEBHOOK_URL, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"X-Signature": signature,
			},
			body: payload,
		});
	},
};
