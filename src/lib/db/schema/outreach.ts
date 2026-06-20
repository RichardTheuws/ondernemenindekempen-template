import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { associations } from "./associations";

// outreach_drafts stores one row per personalized outreach mail.
//
// Unlike pressReleases (one content → many sends), each outreach draft is a
// unique already-merged email to one recipient. The flow: seed-script inserts
// drafts in `draft` status → admin reviews each → marks `approved` or `skipped`
// → server-action sends approved drafts via SES and flips status to `sent`.
//
// `campaign` groups drafts (e.g. "verenigingen-ai-2026-05") so future campaigns
// don't collide. (campaign, slug) is unique so re-running the seed is idempotent.

export const outreachDrafts = sqliteTable(
	"outreach_drafts",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		campaign: text("campaign").notNull(),
		slug: text("slug").notNull(),
		associationId: integer("association_id").references(() => associations.id),
		templateId: text("template_id", { enum: ["A", "B", "C"] }).notNull(),
		toEmail: text("to_email").notNull(),
		voornaam: text("voornaam"),
		subjectRendered: text("subject_rendered").notNull(),
		bodyRendered: text("body_rendered").notNull(),
		status: text("status", {
			enum: ["draft", "approved", "sent", "bounced", "responded", "published", "skipped"],
		})
			.notNull()
			.default("draft"),
		notes: text("notes"),
		responseNotes: text("response_notes"),
		publishedUrl: text("published_url"),
		approvedAt: integer("approved_at"),
		sentAt: integer("sent_at"),
		createdAt: integer("created_at").notNull(),
		updatedAt: integer("updated_at").notNull(),
	},
	(table) => ({
		campaignSlugIdx: uniqueIndex("idx_outreach_drafts_campaign_slug").on(
			table.campaign,
			table.slug,
		),
		statusIdx: index("idx_outreach_drafts_status").on(table.status),
	}),
);

// outreach_backlinks — placed-links registry across ALL outreach channels.
//
// Unified tracking voor:
//  - verenigingen-outreach (FK naar outreach_drafts via source_draft_id)
//  - persberichten-coverage (FK naar press_sends via source_press_send_id)
//  - gastposts op blogs (kind='gastpost', geen source-FK)
//  - citations/directory-submissions (kind='citation', geen source-FK)
//  - overige spontane mentions (kind='overig')
//
// Handmatig ingevoerd door Richard via /admin/outreach/backlinks. Eventueel later
// geautomatiseerd via GSC-API of Ahrefs.

export const outreachBacklinks = sqliteTable(
	"outreach_backlinks",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		kind: text("kind", {
			enum: ["verenigingen", "gastpost", "citation", "press", "overig"],
		}).notNull(),
		campaign: text("campaign"),
		sourceDraftId: integer("source_draft_id").references(() => outreachDrafts.id),
		// sourcePressSendId blijft text (no drizzle FK want press-tabel is een ander schema-bestand)
		sourcePressSendId: integer("source_press_send_id"),
		platformName: text("platform_name").notNull(),
		backlinkUrl: text("backlink_url").notNull(),
		targetUrl: text("target_url"),
		anchorText: text("anchor_text"),
		relAttribute: text("rel_attribute", { enum: ["dofollow", "nofollow", "unknown"] })
			.notNull()
			.default("unknown"),
		placedAt: integer("placed_at"),
		verifiedAt: integer("verified_at"),
		status: text("status", { enum: ["pending", "live", "dead", "lost"] })
			.notNull()
			.default("pending"),
		performanceNotes: text("performance_notes"),
		notes: text("notes"),
		createdAt: integer("created_at").notNull(),
		updatedAt: integer("updated_at").notNull(),
	},
	(table) => ({
		statusIdx: index("idx_outreach_backlinks_status").on(table.status),
		kindIdx: index("idx_outreach_backlinks_kind").on(table.kind),
		platformIdx: index("idx_outreach_backlinks_platform").on(table.platformName),
	}),
);

// outreach_citations — directory/aggregator submissies (Drimble, Eerselvoorelkaar,
// MKB-bedrijvengids, Yelp-equivalents, etc.). Een citation is een formulier-submission
// op een externe directory met als doel onze NAP-info te laten verschijnen, en eventueel
// een dofollow- of nofollow-backlink. Verschilt van een gastpost (= origineel artikel)
// en van een verenigingen-mail (= 1-op-1 personalisatie).

export const outreachCitations = sqliteTable(
	"outreach_citations",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		platformName: text("platform_name").notNull(),
		platformUrl: text("platform_url"),
		submissionUrl: text("submission_url"),
		submissionMethod: text("submission_method", {
			enum: ["form", "email", "api", "manual"],
		})
			.notNull()
			.default("form"),
		submittedData: text("submitted_data"), // free text / JSON wat ingevuld is
		status: text("status", {
			enum: ["todo", "submitted", "accepted", "rejected", "live", "dead"],
		})
			.notNull()
			.default("todo"),
		submittedAt: integer("submitted_at"),
		acceptedAt: integer("accepted_at"),
		liveAt: integer("live_at"),
		resultingBacklinkId: integer("resulting_backlink_id").references(() => outreachBacklinks.id),
		notes: text("notes"),
		createdAt: integer("created_at").notNull(),
		updatedAt: integer("updated_at").notNull(),
	},
	(table) => ({
		statusIdx: index("idx_outreach_citations_status").on(table.status),
		platformIdx: index("idx_outreach_citations_platform").on(table.platformName),
	}),
);

// outreach_gastposts — pitch-naar-publicatie tracker voor gastartikelen op externe
// platforms (Frankwatching, Marketingfacts, Villamedia, etc.). Eén row per artikel-idee,
// met statusflow van idea → drafting → ready → pitched → accepted → revisions → published
// (of rejected). Article body is plain textarea voor v1 (markdown-preview komt later).
// Revisions-counter tracked elke revisions-cyclus voor zichtbaarheid in detail-view.

export const outreachGastposts = sqliteTable(
	"outreach_gastposts",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		platformName: text("platform_name").notNull(),
		platformUrl: text("platform_url"),
		editorName: text("editor_name"),
		editorEmail: text("editor_email"),
		submissionUrl: text("submission_url"),
		articleTitle: text("article_title").notNull(),
		articleExcerpt: text("article_excerpt"),
		articleBody: text("article_body"),
		targetWordCount: integer("target_word_count"),
		anchorTextPlanned: text("anchor_text_planned"),
		status: text("status", {
			enum: [
				"idea",
				"drafting",
				"ready",
				"pitched",
				"accepted",
				"revisions",
				"published",
				"rejected",
			],
		})
			.notNull()
			.default("idea"),
		pitchedAt: integer("pitched_at"),
		acceptedAt: integer("accepted_at"),
		publishedAt: integer("published_at"),
		publishedUrl: text("published_url"),
		resultingBacklinkId: integer("resulting_backlink_id").references(() => outreachBacklinks.id),
		notes: text("notes"),
		revisionsCount: integer("revisions_count").notNull().default(0),
		// Preview-token-flow: stuurt een externe redacteur een password-loze link naar
		// een sobere, noindex-render van article_body. Token is een random 32-char
		// base64url string; vervalt na expires_at. View-counter + last_viewed laten
		// in admin zien of de ontvanger geopend heeft.
		previewToken: text("preview_token"),
		previewTokenCreatedAt: integer("preview_token_created_at"),
		previewTokenExpiresAt: integer("preview_token_expires_at"),
		previewViewsCount: integer("preview_views_count").notNull().default(0),
		previewLastViewedAt: integer("preview_last_viewed_at"),
		createdAt: integer("created_at").notNull(),
		updatedAt: integer("updated_at").notNull(),
	},
	(table) => ({
		statusIdx: index("idx_outreach_gastposts_status").on(table.status),
		platformIdx: index("idx_outreach_gastposts_platform").on(table.platformName),
		previewTokenIdx: uniqueIndex("idx_outreach_gastposts_preview_token").on(table.previewToken),
	}),
);
