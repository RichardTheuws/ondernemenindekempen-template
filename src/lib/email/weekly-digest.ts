import { db } from "@/lib/db";
import { events, articles, businesses } from "@/lib/db/schema";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";

/**
 * Auto-generator voor het wekelijkse nieuwsbrief-concept (PRD activatie F5).
 * Stelt INNER-HTML samen uit live data (events + nieuwe bedrijven + artikelen);
 * de verzendlaag (processNewsletterBatch → wrapTemplate) voegt layout +
 * afmeldlink toe. Lege secties worden weggelaten. De PO reviewt/bewerkt het
 * concept in de bestaande admin-UI vóór verzending.
 *
 * Splitsing: `buildWeeklyDigest()` haalt data op (DB-singleton); `composeDigest()`
 * is puur en deterministisch (unit-getest).
 */

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

const dateFmt = new Intl.DateTimeFormat("nl-NL", {
	weekday: "long",
	day: "numeric",
	month: "long",
});

export interface DigestEvent {
	title: string;
	slug: string;
	startDate: Date;
	location: string | null;
}
export interface DigestBusiness {
	name: string;
	slug: string;
	city: string | null;
}
export interface DigestArticle {
	title: string;
	slug: string;
	excerpt: string | null;
}
export interface DigestData {
	events: DigestEvent[];
	businesses: DigestBusiness[];
	articles: DigestArticle[];
}
export interface WeeklyDigest {
	subject: string;
	bodyHtml: string;
	counts: { events: number; businesses: number; articles: number };
}

export function escapeHtml(s: string): string {
	return s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

const h2 = (t: string) => `<h2 style="color:#1f2937;font-size:18px;margin:24px 0 8px;">${t}</h2>`;
const link = (href: string, label: string) =>
	`<a href="${href}" style="color:#0C7ABF;text-decoration:none;font-weight:600;">${escapeHtml(label)}</a>`;
const muted = (t: string) => `<span style="color:#65707B;font-size:14px;">${t}</span>`;

/** Pure samensteller — geen DB. Lege secties vallen weg. */
export function composeDigest(data: DigestData): WeeklyDigest {
	const sections: string[] = [];

	if (data.events.length > 0) {
		const items = data.events
			.map((e) => {
				const where = e.location ? ` · ${escapeHtml(e.location)}` : "";
				return `<li style="margin-bottom:8px;">${link(`${SITE_URL}/evenementen/${e.slug}`, e.title)}<br>${muted(`${dateFmt.format(e.startDate)}${where}`)}</li>`;
			})
			.join("");
		sections.push(
			`${h2("Agenda — de komende twee weken")}<ul style="padding-left:18px;margin:0;">${items}</ul>`,
		);
	}

	if (data.businesses.length > 0) {
		const items = data.businesses
			.map((b) => {
				const city = b.city ? ` ${muted(`— ${escapeHtml(b.city)}`)}` : "";
				return `<li style="margin-bottom:6px;">${link(`${SITE_URL}/bedrijvengids/${b.slug}`, b.name)}${city}</li>`;
			})
			.join("");
		sections.push(`${h2("Nieuw in de gids")}<ul style="padding-left:18px;margin:0;">${items}</ul>`);
	}

	if (data.articles.length > 0) {
		const items = data.articles
			.map((a) => {
				const ex = a.excerpt ? `<br>${muted(escapeHtml(a.excerpt))}` : "";
				return `<li style="margin-bottom:8px;">${link(`${SITE_URL}/kennisbank/${a.slug}`, a.title)}${ex}</li>`;
			})
			.join("");
		sections.push(
			`${h2("Uit de kennisbank")}<ul style="padding-left:18px;margin:0;">${items}</ul>`,
		);
	}

	const intro =
		'<p style="color:#374151;">Hierbij het wekelijkse overzicht uit de Kempen — aankomende activiteiten, nieuwe bedrijven in de gids en de laatste artikelen.</p>';
	const cta = `<p style="margin-top:24px;color:#374151;">Ondernemer in de Kempen? ${link(`${SITE_URL}/profiel-claimen`, "Claim je gratis profiel")} of ${link(`${SITE_URL}/vraag-en-aanbod`, "plaats een vraag & aanbod")}.</p>`;

	const bodyHtml = [intro, ...sections, cta].join("\n");

	const parts: string[] = [];
	if (data.events.length)
		parts.push(`${data.events.length} ${data.events.length === 1 ? "activiteit" : "activiteiten"}`);
	if (data.businesses.length) parts.push(`${data.businesses.length} nieuwe bedrijven`);
	const subject =
		parts.length > 0
			? `De Kempen deze week — ${parts.join(", ")}`
			: "De Kempen deze week — Ondernemen in de Kempen";

	return {
		subject,
		bodyHtml,
		counts: {
			events: data.events.length,
			businesses: data.businesses.length,
			articles: data.articles.length,
		},
	};
}

/** Haalt live data op en stelt het wekelijkse concept samen. */
export function buildWeeklyDigest(): WeeklyDigest {
	const nowTs = Math.floor(Date.now() / 1000);
	const horizon = nowTs + 14 * 24 * 60 * 60;

	const eventRows = db
		.select({
			title: events.title,
			slug: events.slug,
			startDate: events.startDate,
			location: events.location,
		})
		.from(events)
		.where(
			and(
				eq(events.status, "published"),
				sql`${events.startDate} >= ${nowTs}`,
				sql`${events.startDate} <= ${horizon}`,
			),
		)
		.orderBy(asc(events.startDate))
		.limit(8)
		.all();

	const businessRows = db
		.select({ name: businesses.name, slug: businesses.slug, city: businesses.city })
		.from(businesses)
		.where(eq(businesses.status, "active"))
		.orderBy(sql`COALESCE(${businesses.approvedAt}, ${businesses.createdAt}) DESC`)
		.limit(5)
		.all();

	const articleRows = db
		.select({ title: articles.title, slug: articles.slug, excerpt: articles.excerpt })
		.from(articles)
		.where(and(isNotNull(articles.publishedAt), sql`${articles.publishedAt} <= ${nowTs}`))
		.orderBy(desc(articles.publishedAt))
		.limit(3)
		.all();

	return composeDigest({
		events: eventRows,
		businesses: businessRows,
		articles: articleRows,
	});
}
