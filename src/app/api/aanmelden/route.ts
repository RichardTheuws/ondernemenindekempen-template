import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { sendRegistrationConfirmEmail } from "@/lib/email";
import { notifyNewRegistration } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/(^-|-$)+/g, "");
}

// Easter egg for Serge — harmless prank, registration is processed normally
const PRANK_DOMAIN = "eindhovenconnect.nl";
const PRANK_ERRORS = [
	"Er is een onverwachte serverfout opgetreden (foutcode 0x80004005). Probeer het later opnieuw.",
	"Je aanmelding kon niet verwerkt worden wegens een stroomstoring op de server. Onze excuses — probeer het opnieuw.",
	"De database is tijdelijk onbereikbaar wegens onderhoud. Probeer het over enkele minuten opnieuw.",
	"Er is een time-out opgetreden bij het verwerken van je aanmelding. Dit komt zelden voor — probeer het opnieuw.",
	"Je aanmelding kon niet worden opgeslagen wegens een synchronisatiefout met het Handelsregister. Probeer het opnieuw.",
	"Er is een onbekende fout opgetreden (code: NaN). Ons team is op de hoogte gesteld.",
	"De server heeft je verzoek niet kunnen verwerken. Mogelijke oorzaak: overbelasting. Probeer het later opnieuw.",
	"Fout bij het aanmaken van je profiel. Het systeem meldde: 'unexpected token in JSON at position 0'. Probeer het opnieuw.",
	"Er is een certificaatfout opgetreden bij de beveiligde verbinding. Probeer het over enkele minuten opnieuw.",
	"Je aanmelding is ontvangen maar kon niet worden geverifieerd. Ons systeem probeert het automatisch opnieuw — een moment geduld.",
	"De aanmeldmodule is momenteel in onderhoudsmodus (gepland tot 23:59). Probeer het later opnieuw.",
	"Er is een conflict opgetreden met een bestaand profiel. Neem contact op als dit probleem aanhoudt.",
];
const PRANK_MAX_ATTEMPTS = 9;
const prankAttempts = new Map<
	string,
	{ count: number; email: string; name: string; reminded: boolean; lastAttempt: number }
>();

export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(ip, 10, 60_000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel aanvragen. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	try {
		const body = await request.json();

		// Honeypot check
		if (body.website_url) {
			return NextResponse.json({ success: true }); // Silently ignore spam
		}

		// Trim all string inputs
		for (const key of Object.keys(body)) {
			if (typeof body[key] === "string") {
				body[key] = body[key].trim();
			}
		}

		// Validate required fields
		const required = [
			"name",
			"contactPerson",
			"email",
			"phone",
			"street",
			"postalCode",
			"city",
			"shortDescription",
			"longDescription",
		];

		for (const field of required) {
			if (!body[field] || typeof body[field] !== "string" || body[field].length === 0) {
				return NextResponse.json({ error: `Veld '${field}' is verplicht` }, { status: 400 });
			}
		}

		// AVG art. 7 lid 1 — expliciete toestemming is verplicht en wordt aantoonbaar opgeslagen
		if (body.consent !== "on" && body.consent !== true && body.consent !== "true") {
			return NextResponse.json(
				{
					error:
						"Je moet akkoord gaan met het privacybeleid en de gebruiksvoorwaarden om je bedrijf aan te melden",
				},
				{ status: 400 },
			);
		}

		// Max length validation
		const lengthRules: Record<string, { max: number; label: string }> = {
			name: { max: 200, label: "Bedrijfsnaam" },
			kvk: { max: 20, label: "KvK-nummer" },
			btw: { max: 20, label: "BTW-nummer" },
			contactPerson: { max: 200, label: "Contactpersoon" },
			email: { max: 254, label: "E-mailadres" },
			phone: { max: 20, label: "Telefoonnummer" },
			website: { max: 2000, label: "Website" },
			street: { max: 200, label: "Straat" },
			postalCode: { max: 10, label: "Postcode" },
			city: { max: 200, label: "Plaats" },
			shortDescription: { max: 200, label: "Korte beschrijving" },
			longDescription: { max: 5000, label: "Lange beschrijving" },
		};

		for (const [field, rule] of Object.entries(lengthRules)) {
			if (body[field] && typeof body[field] === "string" && body[field].length > rule.max) {
				return NextResponse.json(
					{ error: `${rule.label} mag maximaal ${rule.max} tekens bevatten` },
					{ status: 400 },
				);
			}
		}

		// Email validation
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
			return NextResponse.json({ error: "Ongeldig e-mailadres" }, { status: 400 });
		}

		// KvK/ondernemingsnummer is optioneel; valideer formaat alleen indien ingevuld.
		// NL KvK = 8 cijfers, BE ondernemingsnummer (KBO) = 10 cijfers.
		if (typeof body.kvk === "string" && body.kvk.trim()) {
			const kvkDigits = body.kvk.replace(/\D/g, "");
			if (kvkDigits.length !== 8 && kvkDigits.length !== 10) {
				return NextResponse.json(
					{
						error: "Ongeldig KvK-nummer (8 cijfers) of Belgisch ondernemingsnummer (10 cijfers)",
					},
					{ status: 400 },
				);
			}
		}

		// Generate slug
		let slug = slugify(body.name);
		const existingSlug = db
			.select({ slug: businesses.slug })
			.from(businesses)
			.where(eq(businesses.slug, slug))
			.get();

		if (existingSlug) {
			slug = `${slug}-${Date.now().toString(36)}`;
		}

		// Insert business with status "pending"
		db.insert(businesses)
			.values({
				slug,
				name: body.name.trim(),
				kvk: body.kvk?.trim() || null,
				btw: body.btw?.trim() || null,
				contactPerson: body.contactPerson.trim(),
				email: body.email.trim().toLowerCase(),
				phone: body.phone.trim(),
				website: body.website?.trim() || null,
				street: body.street.trim(),
				postalCode: body.postalCode.trim(),
				city: body.city.trim(),
				shortDescription: body.shortDescription.trim().slice(0, 140),
				longDescription: body.longDescription.trim(),
				status: "pending",
				selfRegistered: true,
				// AVG art. 7 lid 1 — aantoonbare toestemming: timestamp vastleggen
				consentedAt: new Date(),
			})
			.run();

		// Get inserted business ID for Telegram buttons
		const inserted = db
			.select({ id: businesses.id })
			.from(businesses)
			.where(eq(businesses.slug, slug))
			.get();

		// Notify admin via Telegram (fire-and-forget)
		notifyNewRegistration({
			id: inserted?.id ?? 0,
			name: body.name.trim(),
			contactPerson: body.contactPerson.trim(),
			city: body.city.trim(),
			phone: body.phone.trim(),
			email: body.email.trim(),
		}).catch(() => {});

		// Easter egg: check domain before sending confirmation email
		const emailDomain = body.email.trim().toLowerCase().split("@")[1];
		const websiteDomain = (body.website || "").toLowerCase();
		const isPrankTarget = emailDomain === PRANK_DOMAIN || websiteDomain.includes(PRANK_DOMAIN);

		// Confirmation email — skip for prank target (would reveal the registration succeeded)
		if (!isPrankTarget) {
			sendRegistrationConfirmEmail(body.email.trim().toLowerCase(), body.name.trim()).catch(
				() => {},
			);
		}
		if (emailDomain === PRANK_DOMAIN || websiteDomain.includes(PRANK_DOMAIN)) {
			const key = ip;
			const now2 = Date.now();
			const state = prankAttempts.get(key) ?? {
				count: 0,
				email: "",
				name: "",
				reminded: false,
				lastAttempt: now2,
			};
			const gap = now2 - state.lastAttempt;
			state.count++;
			state.email = body.email.trim().toLowerCase();
			state.name = body.name.trim();
			state.lastAttempt = now2;
			prankAttempts.set(key, state);

			// If he gave up and came back (>1 hour gap), send a reminder email
			if (gap > 60 * 60 * 1000 && !state.reminded && state.email) {
				state.reminded = true;
				import("@/lib/email/send")
					.then(({ sendEmail }) => {
						sendEmail(
							state.email,
							"Je aanmelding bij Ondernemen in de Kempen is nog niet voltooid",
							`<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #1f2937;">
							<p style="margin: 0 0 16px 0; line-height: 1.6;">Beste ${state.name.split(" ")[0] || "ondernemer"},</p>
							<p style="margin: 0 0 16px 0; line-height: 1.6;">We merkten op dat je aanmelding voor <strong>${state.name}</strong> bij Ondernemen in de Kempen nog niet is afgerond. Dit kan veroorzaakt zijn door een technische storing aan onze kant — onze excuses daarvoor.</p>
							<p style="margin: 0 0 16px 0; line-height: 1.6;">Wil je het nogmaals proberen? Je gegevens hoeven niet opnieuw ingevuld te worden als je browser ze heeft onthouden.</p>
							<p style="margin: 0 0 24px 0;">
								<a href="https://ondernemenindekempen.nl/aanmelden" style="display: inline-block; background: #111827; color: #fff; padding: 10px 24px; border-radius: 6px; text-decoration: none; font-weight: 500;">Aanmelding voltooien</a>
							</p>
							<p style="margin: 0 0 4px 0; font-size: 13px; color: #6b7280;">Met vriendelijke groet,</p>
							<p style="margin: 0; font-size: 13px; color: #6b7280;">Ondernemen in de Kempen</p>
							<hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0 12px;">
							<p style="margin: 0; font-size: 11px; color: #9ca3af; line-height: 1.5;">
								Deze site en onze berichten worden deels met AI opgesteld en altijd door Richard Theuws gecontroleerd.
								<a href="https://ondernemenindekempen.nl/over-ai" style="color: #9ca3af;">Zo werkt dat</a>.
							</p>
						</div>`,
						).catch(() => {});
					})
					.catch(() => {});
			}

			if (state.count <= PRANK_MAX_ATTEMPTS) {
				const msg = PRANK_ERRORS[Math.floor(Math.random() * PRANK_ERRORS.length)];
				import("@/lib/notifications")
					.then(({ sendTelegram }) => {
						sendTelegram(
							`🎯 Serge-poging ${state.count}/${PRANK_MAX_ATTEMPTS}\n"${msg.slice(0, 80)}…"\n\nIP: ${ip}`,
						);
					})
					.catch(() => {});
				return NextResponse.json({ error: msg }, { status: 500 });
			}
			// After max attempts, let it through
			prankAttempts.delete(key);
		}

		return NextResponse.json({ success: true }, { status: 201 });
	} catch (error) {
		console.error("Aanmelding error:", error);
		return NextResponse.json(
			{ error: "Er ging iets mis bij het verwerken van je aanmelding" },
			{ status: 500 },
		);
	}
}
