/**
 * OIDK Community — single source of truth for the forum + moderation + notifications
 * + onboarding + cross-border-lite API surface.
 *
 * This file IS the contract. Both the API route handlers in `src/app/api/community/**`
 * and the React components in `src/app/(public)/community/**` import from here. If the
 * shape you need is not represented yet, add it HERE first, run the contract-verifier
 * agent, then update the implementations. Never fork a local type in a handler or a
 * component — that is exactly how v1.18 lost a full day to API/UI drift.
 *
 * Conventions:
 * - Enums are `as const` arrays; union types are derived via `(typeof X)[number]`.
 * - Dates cross the API wire as **unix seconds (number)** for created_at / updated_at
 *   style columns (matching the existing `businesses`, `conversations` pattern and
 *   avoiding `unstable_cache`-JSON-serialisation pitfalls) and as **ISO-8601 strings**
 *   only where the UI really needs a formatted date (shippedAt in roadmap/types.ts
 *   is the precedent; we do NOT introduce new ISO-string fields in v1).
 * - IDs are `number` (SQLite AUTOINCREMENT). Slugs are `string`.
 * - `field?: T | null` means nullable on the DB side; `field?: T` means optional on
 *   API input only (never null over the wire).
 *
 * When adding something not documented in `prd-forum-05-tech-arch.md`: mark the JSDoc
 * with `@note` and a one-line justification.
 */

// ---------------------------------------------------------------------------
// Enums — pillars, statuses, emojis, notifications, trust, moderation
// ---------------------------------------------------------------------------

/**
 * The five forum pillars. Pulled from PRD brief-05 §1.1 and the seed data in
 * §9.2 (`forum_categories.pillar` CHECK-constraint).
 *
 * Sort order in UI: community first (default landing), then crossborder
 * (visibility-boost for the BTW/TVA helpdesk), vakgebied, regio, help.
 */
export const PILLARS = ["community", "vakgebied", "crossborder", "regio", "help"] as const;

export type Pillar = (typeof PILLARS)[number];

/** Nederlandse labels voor elke pillar — UI-gebruik in nav-tabs + category-headers. */
export const PILLAR_LABELS: Record<Pillar, string> = {
	community: "Community",
	vakgebied: "Vakgebied",
	crossborder: "Grensregio",
	regio: "Regio",
	help: "Hulp & uitleg",
};

/**
 * Country-scope waarden op `forum_categories.country_scope`. Bepaalt wie mag
 * **posten** in een categorie (`all` = beiden, `nl` = NL-ondernemers, `be` = BE).
 * Zichtbaarheid (lezen) is nooit beperkt door country_scope — zie edge case 4.16.
 */
export const CATEGORY_COUNTRY_SCOPES = ["all", "nl", "be"] as const;
export type CategoryCountryScope = (typeof CATEGORY_COUNTRY_SCOPES)[number];

/** Land-code voor profiel + thread + listing. `null` = onbekend/legacy data. */
export const COUNTRIES = ["nl", "be"] as const;
export type Country = (typeof COUNTRIES)[number];

/**
 * Forum thread lifecycle. Definities uit state machine §6.1:
 * - `draft`: not yet published (auteur ziet alleen eigen draft)
 * - `published`: live, indexed, searchable
 * - `under_review`: 2+ reports binnen → automatische review-queue
 * - `hidden`: mod-actie, publieke preview toont "verborgen door moderator"
 * - `archived`: read-only historische thread, nog steeds zoekbaar
 * - `locked`: zichtbaar maar geen nieuwe comments toegestaan
 */
export const THREAD_STATUSES = [
	"draft",
	"published",
	"under_review",
	"hidden",
	"archived",
	"locked",
] as const;
export type ThreadStatus = (typeof THREAD_STATUSES)[number];

/**
 * Comment lifecycle. Eenvoudiger dan thread: geen pin/lock/archive op comment-niveau.
 * `edited` wordt niet in DB opgeslagen als status maar afgeleid uit `editedAt !== null`.
 * De enum hier bevat `edited` voor UI-weergave (badge "bewerkt").
 */
export const COMMENT_STATUSES = [
	"published",
	"edited",
	"under_review",
	"hidden",
	"deleted",
] as const;
export type CommentStatus = (typeof COMMENT_STATUSES)[number];

/** UI-label per thread-status — getoond in status-badges. */
export const THREAD_STATUS_LABELS: Record<ThreadStatus, string> = {
	draft: "Concept",
	published: "Live",
	under_review: "Onder review",
	hidden: "Verborgen",
	archived: "Gearchiveerd",
	locked: "Gesloten",
};

/** UI-label per comment-status — getoond in status-badges. */
export const COMMENT_STATUS_LABELS: Record<CommentStatus, string> = {
	published: "Live",
	edited: "Bewerkt",
	under_review: "Onder review",
	hidden: "Verborgen",
	deleted: "Verwijderd",
};

/**
 * Tailwind class-fragments per thread-status — gedempt, passend bij
 * bestaande roadmap-status-stijlen. Gebruikt in thread-list en detail-header.
 */
export const THREAD_STATUS_STYLES: Record<ThreadStatus, string> = {
	draft: "bg-gray-100 text-gray-700 border-gray-200",
	published: "bg-emerald-50 text-emerald-800 border-emerald-200",
	under_review: "bg-amber-50 text-amber-800 border-amber-200",
	hidden: "bg-slate-200 text-slate-700 border-slate-300",
	archived: "bg-gray-100 text-gray-600 border-gray-200",
	locked: "bg-slate-100 text-slate-700 border-slate-300",
};

/** Tailwind class-fragments per comment-status. */
export const COMMENT_STATUS_STYLES: Record<CommentStatus, string> = {
	published: "bg-emerald-50 text-emerald-800 border-emerald-200",
	edited: "bg-[#0C7ABF]/10 text-[#0C7ABF] border-[#0C7ABF]/20",
	under_review: "bg-amber-50 text-amber-800 border-amber-200",
	hidden: "bg-slate-200 text-slate-700 border-slate-300",
	deleted: "bg-gray-100 text-gray-600 border-gray-200",
};

/**
 * De 6 zakelijke reactie-emojis. Vastgelegd in brief-04 §2.6 + brief-05 §1.4.
 * Opgeslagen als string-key in `forum_thread_reactions.emoji` /
 * `forum_comment_reactions.emoji` (CHECK-constraint). UI-mapping naar Unicode
 * staat in `REACTION_EMOJI_GLYPHS` hieronder.
 *
 * Bewuste keuze: GEEN 👍/👎 (polarisatie), GEEN 😂🔥💀 (register te casual).
 */
export const REACTION_EMOJIS = [
	"interesse",
	"samenwerken",
	"vraag",
	"tip",
	"lokaal",
	"bedankt",
] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

/** Unicode-glyphs per zakelijke emoji — wat de UI daadwerkelijk rendert. */
export const REACTION_EMOJI_GLYPHS: Record<ReactionEmoji, string> = {
	interesse: "👍",
	samenwerken: "🤝",
	vraag: "❓",
	tip: "💡",
	lokaal: "📍",
	bedankt: "✅",
};

/** Nederlandse hover-labels voor elk van de 6 reactie-emojis. */
export const REACTION_EMOJI_LABELS: Record<ReactionEmoji, string> = {
	interesse: "Interesse",
	samenwerken: "Laten we praten",
	vraag: "Vraag",
	tip: "Tip",
	lokaal: "Lokaal relevant",
	bedankt: "Bedankt / bevestigd",
};

/**
 * Notificatie-niveau per subscription (category of thread).
 * - `all`: alle nieuwe posts en replies
 * - `mentions`: alleen als je expliciet @mentioned wordt (default)
 * - `none`: muted, inclusief mentions (mute overrulet alles binnen de target scope)
 *
 * @note edge case 4.8: `none` op category-sub blokkeert mentions niet — mentions
 * vallen onder `notification_preferences.mention`, niet onder subscription-niveau.
 */
export const NOTIFICATION_LEVELS = ["all", "mentions", "none"] as const;
export type NotificationLevel = (typeof NOTIFICATION_LEVELS)[number];

/**
 * Digest-frequentie per subscription en globaal per user.
 * Brief 05 gebruikt zowel `realtime|daily|weekly|never` (subscriptions) als
 * `immediate|daily|weekly|never` (task spec). We kiezen één set: `immediate`
 * (synonym voor realtime) is duidelijker voor eindgebruikers.
 *
 * @note `immediate` = direct, geen aggregatie. `never` = volledige stilte
 * binnen dit kanaal/scope.
 */
export const DIGEST_FREQUENCIES = ["immediate", "daily", "weekly", "never"] as const;
export type DigestFrequency = (typeof DIGEST_FREQUENCIES)[number];

/**
 * De 3 notificatie-kanalen. Elk kanaal heeft eigen preferences per event-type.
 */
export const NOTIFICATION_CHANNELS = ["in_app", "email", "telegram"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

/**
 * Alle event-types die een notificatie kunnen triggeren. Superset van brief-05
 * §1.12: de task spec voegt expliciet `listing_expiring` + `report_resolved` toe.
 *
 * @note `digest_daily` / `digest_weekly` zijn **niet** events maar delivery-modes —
 * ze staan hier wel in om de DB-tabel één CHECK-enum te geven, consistent met
 * brief-05. In UI negeren we deze twee in de event-preferences grid.
 */
export const NOTIFICATION_EVENT_TYPES = [
	"new_thread",
	"new_comment",
	"reply_to_thread",
	"reply_to_comment",
	"mention",
	"reaction",
	"report_filed",
	"report_resolved",
	"listing_contact",
	"listing_expiring",
	"digest_daily",
	"digest_weekly",
	"system_announcement",
] as const;
export type NotificationEventType = (typeof NOTIFICATION_EVENT_TYPES)[number];

/** UI-label per notificatie-event-type. */
export const NOTIFICATION_EVENT_LABELS: Record<NotificationEventType, string> = {
	new_thread: "Nieuwe thread in geabonneerde categorie",
	new_comment: "Nieuwe reactie in thread die je volgt",
	reply_to_thread: "Reactie op jouw thread",
	reply_to_comment: "Reactie op jouw reactie",
	mention: "Iemand noemt je (@mention)",
	reaction: "Iemand reageert op jouw post",
	report_filed: "Er is een rapport ingediend (moderator)",
	report_resolved: "Jouw rapport is afgehandeld",
	listing_contact: "Iemand neemt contact op over je aanbieding",
	listing_expiring: "Je aanbieding verloopt binnenkort",
	digest_daily: "Dagelijkse digest",
	digest_weekly: "Wekelijkse digest",
	system_announcement: "Platform-aankondiging",
};

/**
 * Report-redenen. Union van brief-05 §1.9 (`spam|scam|harassment|off_topic|nsfw|illegal|misleading|other`)
 * + task spec (`personal_attack`). De task spec is bindend → we namen `personal_attack`
 * over als apart bucket (scherper dan `harassment`, matcht 2026-landscape trend naar
 * gedifferentieerde reason-labels).
 *
 * @note Database CHECK-constraint in setup-all-tables.ts moet op deze 9 waarden staan.
 */
export const REPORT_REASONS = [
	"spam",
	"off_topic",
	"scam",
	"harassment",
	"personal_attack",
	"nsfw",
	"illegal",
	"misleading",
	"other",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** Nederlandse labels per report-reden. */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
	spam: "Spam of ongewenste promotie",
	off_topic: "Past niet in deze categorie",
	scam: "Oplichting of misleiding",
	harassment: "Intimidatie of bedreiging",
	personal_attack: "Persoonlijke aanval",
	nsfw: "Aanstootgevende inhoud",
	illegal: "Illegale activiteit",
	misleading: "Feitelijk onjuist of misleidend",
	other: "Anders (lichte toelichting vereist)",
};

/**
 * Status van een content report. Brief-05 §1.9 definieert 5 waarden —
 * de task spec geeft een lichtere naamgeving (`open|under_review|resolved_ok|resolved_hidden|dismissed`).
 * Beiden naast elkaar zou verwarrend worden; we volgen de task-spec-namen als
 * canonical enum en mappen oude DB-waarden 1-op-1:
 * - `resolved_valid` → `resolved_hidden` (report was terecht, target nu verborgen)
 * - `resolved_invalid` → `resolved_ok` (report was onterecht, target blijft live)
 * - `duplicate` → `dismissed`
 *
 * @note Bij schema-migratie in Sprint 1: seed CHECK-constraint op deze 5 waarden.
 */
export const REPORT_STATUSES = [
	"open",
	"under_review",
	"resolved_ok",
	"resolved_hidden",
	"dismissed",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** UI-label per report-status. */
export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
	open: "Open",
	under_review: "Onder review",
	resolved_ok: "Afgerond — geen actie",
	resolved_hidden: "Afgerond — verborgen",
	dismissed: "Afgewezen (duplicaat of ongeldig)",
};

/**
 * Moderator-acties. Elke actie van een mod of admin wordt in `moderation_log`
 * vastgelegd met een `action` string uit deze enum. Union van brief-05 §1.10
 * CHECK-constraint + de task-spec shortlist (`hide|unhide|lock|unlock|archive|pin|unpin|resolve_report|dismiss_report`).
 *
 * @note `resolve_report` + `dismiss_report` zijn meta-acties die bovenop
 * een target-actie (hide/lock/...) komen — in de log komen er bij een
 * resolve-flow vaak twee rijen: één voor `resolve_report` en één voor de
 * uiteindelijke target-transition.
 */
export const MODERATION_ACTIONS = [
	"hide",
	"unhide",
	"lock",
	"unlock",
	"archive",
	"unarchive",
	"pin",
	"unpin",
	"move_category",
	"warn_user",
	"suspend_user",
	"unsuspend_user",
	"close_listing",
	"reopen_listing",
	"delete",
	"restore",
	"resolve_report",
	"dismiss_report",
] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

/** UI-label per moderation-action (gebruikt in publieke moderation-log). */
export const MODERATION_ACTION_LABELS: Record<ModerationAction, string> = {
	hide: "Verborgen",
	unhide: "Weer zichtbaar gemaakt",
	lock: "Gesloten voor nieuwe reacties",
	unlock: "Weer geopend",
	archive: "Gearchiveerd",
	unarchive: "Uit archief gehaald",
	pin: "Vastgepind",
	unpin: "Losgemaakt",
	move_category: "Verplaatst naar andere categorie",
	warn_user: "Gebruiker gewaarschuwd",
	suspend_user: "Gebruiker geschorst",
	unsuspend_user: "Schorsing opgeheven",
	close_listing: "Aanbieding gesloten",
	reopen_listing: "Aanbieding heropend",
	delete: "Verwijderd",
	restore: "Hersteld",
	resolve_report: "Rapport afgerond",
	dismiss_report: "Rapport afgewezen",
};

/** Trust-levels 0-3. Intern, nooit publiek zichtbaar (Principe 8, brief-05 §0). */
export const TRUST_LEVELS = [0, 1, 2, 3] as const;
export type TrustLevel = (typeof TRUST_LEVELS)[number];

/**
 * De 5 onboarding-stappen na een succesvolle claim. Naming per task-spec,
 * in volgorde waarin de wizard ze presenteert.
 *
 * Mapping naar brief-05 §1.13 (DB `step` enum):
 * - `ken_ons`           → `welcome` in DB
 * - `profiel_aanvullen` → `profile_complete`
 * - `subscribe`         → `first_subscriptions` (combineert ook `notification_prefs`)
 * - `eerste_post`       → `first_post_prompt`
 * - `klaar`             → `completed`
 *
 * `skipped` is een state die niet in de UI-wizard-flow zit maar wel in de
 * state-tabel kan staan; gemodelleerd als `OnboardingLifecycle` hieronder.
 *
 * @note Het verschil met brief-05 (6 stappen) is bewust: `first_subscriptions` en
 * `notification_prefs` zijn in de UI ineengeklapt tot één stap `subscribe`
 * (per Richard-feedback, task spec).
 */
export const ONBOARDING_STEPS = [
	"ken_ons",
	"profiel_aanvullen",
	"subscribe",
	"eerste_post",
	"klaar",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** UI-label per onboarding-stap (getoond in stepper-progress bovenin). */
export const ONBOARDING_STEP_LABELS: Record<OnboardingStep, string> = {
	ken_ons: "Welkom",
	profiel_aanvullen: "Profiel compleet",
	subscribe: "Abonnementen + voorkeuren",
	eerste_post: "Eerste actie",
	klaar: "Klaar",
};

/**
 * Onboarding-levensfase voor state-tabel. `active` = midden in de wizard,
 * `skipped` = gebruiker heeft op "Overslaan" gedrukt (banner blijft zichtbaar
 * tot actief dismissed), `completed` = alle stappen doorlopen.
 */
export const ONBOARDING_LIFECYCLE = ["active", "skipped", "completed"] as const;
export type OnboardingLifecycle = (typeof ONBOARDING_LIFECYCLE)[number];

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

/** Generieke API-error-shape, 1-op-1 uit brief-05 §2.1. */
export interface ApiError {
	/** Machine-readable code, bijv. "E_FORUM_RATE_LIMIT". */
	code: ForumErrorCode;
	/** User-facing NL-copy. */
	message: string;
	/** Developer-facing EN-copy (optioneel, niet voor UI). */
	detail?: string;
	/** Bij 429: hoe lang wachten voor retry. */
	retryAfterSeconds?: number;
	/** Veld-level validatiefouten (alleen bij 422). */
	fields?: Record<string, string>;
}

/** Generieke paginatie-envelope. Identiek aan brief-05 §2.1. */
export interface Pagination {
	page: number;
	perPage: number;
	total: number;
	hasMore: boolean;
}

/**
 * Standard success/failure envelope. Handlers retourneren een discriminated
 * union { ok: true, ... } | { ok: false, error: ApiError } — consistent met
 * bestaand roadmap-vote-pattern.
 */
export type ApiResult<TSuccess> = ({ ok: true } & TSuccess) | { ok: false; error: ApiError };

// ---------------------------------------------------------------------------
// Entity shapes — forum side
// ---------------------------------------------------------------------------

/**
 * Een forum-categorie zoals gelezen uit `forum_categories`. Denormalised
 * `threadCount` en `lastActivityAt` komen direct uit de kolom (trigger-onderhouden).
 */
export interface ForumCategory {
	id: number;
	slug: string;
	name: string;
	description?: string | null;
	parentId?: number | null;
	pillar: Pillar;
	moderatorGroupId?: number | null;
	sortOrder: number;
	isBtwHelpdesk: boolean;
	/**
	 * v1.1 — anoniem posten is geskipped in v1 (Q7 uit main §10). Flag blijft
	 * in schema en in deze type, maar wordt in v1-UI nergens gelezen.
	 */
	isAnonymousAllowed: boolean;
	countryScope: CategoryCountryScope;
	minTrustLevel: TrustLevel;
	threadCount: number;
	/** Unix seconds, null bij lege categorie. */
	lastActivityAt?: number | null;
	/** Unix seconds. */
	createdAt: number;
}

/**
 * Verrijkte category-entity met publieke mod-regels en (indien ingelogd) de
 * subscription-status van de current-user.
 */
export interface ForumCategoryDetail extends ForumCategory {
	/** Publieke moderatie-spelregels in markdown — v1.1 optioneel, v1 null. */
	rulesMd?: string | null;
	/** Subscription-staat voor current user, `null` als niet-ingelogd. */
	subscription?: ForumSubscriptionSummary | null;
}

/**
 * Summary-view van een thread voor lijsten (category-detail, search-results).
 */
export interface ForumThreadSummary {
	id: number;
	slug: string;
	categoryId: number;
	categorySlug: string;
	categoryName: string;
	title: string;
	/** Eerste ~200 woorden van body (SEO-preview zonder auth). */
	excerpt: string;
	status: ThreadStatus;
	isPinned: boolean;
	isLocked: boolean;
	/** `null` bij anonieme post of country-onbekende legacy-user. */
	country?: Country | null;
	/** Business-name van auteur. `"Anoniem lid"` bij anonieme threads. */
	authorName: string;
	authorSlug?: string | null;
	authorLogoUrl?: string | null;
	viewCount: number;
	commentCount: number;
	reactionCount: number;
	lastActivityAt: number;
	createdAt: number;
}

/**
 * Volledige thread-entity incl. gerenderde HTML + reactie-tellers per emoji.
 * Gebruikt voor thread-detail response.
 */
export interface ForumThread extends ForumThreadSummary {
	body: string;
	bodyHtml: string;
	reactionCounts: Partial<Record<ReactionEmoji, number>>;
	/** ISO-8601 edit-timestamp in seconds, null als nooit bewerkt. */
	updatedAt: number;
	/** Soft-delete marker — UI rendert als "Deze thread is verwijderd" als niet-null. */
	deletedAt?: number | null;
}

/** Single comment row, zonder tree-structuur (`parentCommentId` is top-level-only). */
export interface ForumComment {
	id: number;
	threadId: number;
	authorId: number;
	parentCommentId?: number | null;
	authorName: string;
	authorSlug?: string | null;
	authorLogoUrl?: string | null;
	body: string;
	bodyHtml: string;
	status: CommentStatus;
	isAnonymous: boolean;
	reactionCount: number;
	reactionCounts: Partial<Record<ReactionEmoji, number>>;
	createdAt: number;
	/** Unix seconds, null als nooit bewerkt. */
	editedAt?: number | null;
	/** Soft-delete marker. */
	deletedAt?: number | null;
}

/**
 * 1-niveau-diepe commenttree: top-level comment met eventuele replies.
 * Brief 05 §1.3 kapt diepte op 1 bewust (voorkomt Reddit-style-nesting-hel).
 */
export interface ForumCommentTree {
	comment: ForumComment;
	replies: ForumComment[];
}

/** Reactie-rij (join-tabel forum_thread_reactions / forum_comment_reactions). */
export interface ForumReaction {
	id: number;
	userId: number;
	targetType: "thread" | "comment";
	targetId: number;
	emoji: ReactionEmoji;
	createdAt: number;
}

/** Subscription-entity (category of thread). */
export interface ForumSubscription {
	id: number;
	userId: number;
	targetType: "category" | "thread";
	targetId: number;
	notificationLevel: NotificationLevel;
	digestFrequency: DigestFrequency;
	/** Unix seconds; mute verloopt op deze tijd. Null = geen mute. */
	mutedUntil?: number | null;
	createdAt: number;
}

/** Lichtgewicht subscription-summary voor thread/category-headers. */
export interface ForumSubscriptionSummary {
	targetType: "category" | "thread";
	targetId: number;
	notificationLevel: NotificationLevel;
	digestFrequency: DigestFrequency;
	mutedUntil?: number | null;
}

/** Mention-rij — een @username ref in een thread of comment. */
export interface ForumMention {
	id: number;
	sourceType: "thread" | "comment";
	sourceId: number;
	mentionedUserId: number;
	createdAt: number;
	/** Unix seconds; null = nog niet genotificeerd. */
	notifiedAt?: number | null;
}

/** Moderatie-log-entry zoals getoond in publieke log. */
export interface ModerationLogEntry {
	id: number;
	actorId: number;
	actorName: string;
	actorRole: "admin" | "moderator" | "system";
	targetType: "thread" | "comment" | "listing" | "user_profile" | "category";
	targetId: number;
	/** Canonieke URL van het target, `null` als target soft-deleted/hidden is. */
	targetUrl?: string | null;
	action: ModerationAction;
	/** Machine-code bijv. "spam_detected". Niet voor UI. */
	reasonCode: string;
	/** NL-tekst voor publieke weergave. */
	reasonPublicText: string;
	/** Ref naar het onderliggende report, als van toepassing. */
	relatedReportId?: number | null;
	createdAt: number;
}

/** Content-report entity. Privé `details`/`resolutionNotes` alleen voor mods. */
export interface ContentReport {
	id: number;
	reporterId?: number | null;
	targetType: "thread" | "comment" | "listing" | "user_profile";
	targetId: number;
	reason: ReportReason;
	details?: string | null;
	status: ReportStatus;
	resolvedBy?: number | null;
	resolvedAt?: number | null;
	/** Alleen in admin-response. */
	resolutionNotes?: string | null;
	createdAt: number;
}

/** Trust-level-record, intern. Never sent to UI buiten admin-context. */
export interface UserTrustLevel {
	userId: number;
	level: TrustLevel;
	profileScore: number;
	activityScore: number;
	reportScore: number;
	computedAt: number;
	/** JSON-breakdown voor moderatie-transparantie. */
	reasons: string[];
}

/** Granulaire per-user × per-channel × per-event notificatie-voorkeur. */
export interface NotificationPreference {
	id: number;
	userId: number;
	channel: NotificationChannel;
	eventType: NotificationEventType;
	enabled: boolean;
	updatedAt: number;
}

/** Aggregate view van alle preferences voor current user, per event + channel. */
export interface NotificationPreferenceMatrix {
	/**
	 * Matrix[eventType][channel] = enabled. Alle 13 event-types × 3 channels
	 * gevuld (ook OFF-entries, voor UI-grid rendering).
	 */
	preferences: Record<NotificationEventType, Record<NotificationChannel, boolean>>;
	/** Globale digest-frequentie (afgeleid van `user_digest_frequency`-kolom of default). */
	digestFrequency: DigestFrequency;
	/** Is Telegram aan dit account gekoppeld? Beïnvloedt telegram-kolom zichtbaarheid. */
	telegramLinked: boolean;
}

/** Onboarding-state van één gebruiker. */
export interface UserOnboardingState {
	userId: number;
	/** Huidige stap waar gebruiker zich in bevindt. `klaar` = afgerond. */
	step: OnboardingStep;
	lifecycle: OnboardingLifecycle;
	/** Welke stappen al afgevinkt zijn (kan niet-sequentieel vooruit lopen). */
	stepsCompleted: OnboardingStep[];
	startedAt: number;
	completedAt?: number | null;
	skippedAt?: number | null;
	lastSeenAt: number;
}

// ---------------------------------------------------------------------------
// API Request/Response shapes — Forum
// ---------------------------------------------------------------------------

// ---- Categories -----------------------------------------------------------

/**
 * GET /api/community/categories
 * Publiek leesbaar, 5-min unstable_cache. Retourneert categorieën gegroepeerd
 * per pillar, gesorteerd op `sortOrder`.
 */
export interface CategoriesListResponse {
	pillars: Array<{
		pillar: Pillar;
		categories: ForumCategory[];
	}>;
}

/**
 * GET /api/community/categories/[slug]?page=1
 * Publiek leesbaar; `subscription` is null voor anonieme bezoekers.
 */
export interface CategoryDetailResponse {
	category: ForumCategoryDetail;
	threads: ForumThreadSummary[];
	pagination: Pagination;
}

// ---- Threads --------------------------------------------------------------

/** POST /api/community/threads — create nieuwe thread. */
export interface CreateThreadRequest {
	categoryId: number;
	/** 6-160 chars, plain text. */
	title: string;
	/** 20-20000 chars, markdown. */
	body: string;
	/** Alleen als categorie `isAnonymousAllowed=true`. v1: negeer. */
	isAnonymous?: boolean;
	/** Verplicht voor trust-level 0 users (zie brief-05 §8.4). */
	altchaSolution?: string;
	/** Post zelfde thread naar Telegram-kanaal (opt-in, trust >= 2). */
	telegramCrosspost?: boolean;
	/** Honeypot-veld — server moet dit leeg zien. */
	websiteUrl?: string;
}

/** Succes + meta over post-review-outcome. */
export type CreateThreadResponse = ApiResult<{
	threadId: number;
	slug: string;
	status: Extract<ThreadStatus, "published" | "under_review">;
	url: string;
}>;

/**
 * GET /api/community/threads/[id]?page=1
 * Dynamic (bevat per-user `canEdit`, `myReactions`, `subscription`).
 */
export interface ThreadDetailResponse {
	thread: ForumThread;
	comments: ForumCommentTree[];
	pagination: Pagination;
	/**
	 * Reactie-staat voor current user.
	 * `threadReactions` = emojis waarmee deze user op de thread heeft gereageerd.
	 * `commentReactions[commentId]` = emojis per comment.
	 */
	myReactions: {
		threadReactions: ReactionEmoji[];
		commentReactions: Record<number, ReactionEmoji[]>;
	};
	/** Kan current user de thread bewerken? (15-min auteur-window OR mod/admin). */
	canEdit: boolean;
	/** Kan current user lock/unlock? (mod/admin). */
	canLock: boolean;
	/** Kan current user verwijderen? (auteur 15-min OR admin). */
	canDelete: boolean;
	/** Subscription-staat voor current user. */
	subscription: ForumSubscriptionSummary | null;
}

/** PATCH /api/community/threads/[id] — alleen auteur binnen 15m of mod. */
export interface UpdateThreadRequest {
	title?: string;
	body?: string;
}

export type UpdateThreadResponse = ApiResult<{
	thread: ForumThread;
}>;

/** DELETE /api/community/threads/[id] — soft-delete, 200 op succes. */
export type DeleteThreadResponse = ApiResult<{
	threadId: number;
	deletedAt: number;
}>;

// ---- Comments -------------------------------------------------------------

/** POST /api/community/threads/[id]/comments — reageer op thread of top-level-comment. */
export interface CreateCommentRequest {
	/** 2-10000 chars, markdown. */
	body: string;
	/** Reply op een top-level-comment; diepere nesting geweigerd door API. */
	parentCommentId?: number;
	isAnonymous?: boolean;
	altchaSolution?: string;
	/** Honeypot-veld. */
	websiteUrl?: string;
}

export type CreateCommentResponse = ApiResult<{
	commentId: number;
	status: Extract<CommentStatus, "published" | "under_review">;
	parentCommentId: number | null;
}>;

/** PATCH /api/community/threads/[id]/comments/[cid] — auteur 15-min of mod. */
export interface UpdateCommentRequest {
	body: string;
}

export type UpdateCommentResponse = ApiResult<{
	comment: ForumComment;
}>;

/** DELETE /api/community/threads/[id]/comments/[cid] — soft-delete. */
export type DeleteCommentResponse = ApiResult<{
	commentId: number;
	deletedAt: number;
}>;

// ---- Reactions ------------------------------------------------------------

/** POST /api/community/reactions — toggle (idempotent). */
export interface ToggleReactionRequest {
	targetType: "thread" | "comment";
	targetId: number;
	emoji: ReactionEmoji;
}

export type ToggleReactionResponse = ApiResult<{
	/** true = reactie toegevoegd, false = reactie verwijderd. */
	active: boolean;
	counts: Partial<Record<ReactionEmoji, number>>;
}>;

// ---- Subscriptions --------------------------------------------------------

/** POST /api/community/subscriptions — upsert. */
export interface UpdateSubscriptionRequest {
	targetType: "category" | "thread";
	targetId: number;
	notificationLevel: NotificationLevel;
	digestFrequency?: DigestFrequency;
	/** Unix seconds — zet mute tot dit tijdstip. Null verwijdert mute. */
	mutedUntil?: number | null;
}

export type UpdateSubscriptionResponse = ApiResult<{
	subscription: ForumSubscription;
}>;

/** GET /api/community/subscriptions — alle subscriptions van current user. */
export interface MySubscriptionsResponse {
	categories: Array<{
		category: ForumCategory;
		subscription: ForumSubscriptionSummary;
	}>;
	threads: Array<{
		thread: ForumThreadSummary;
		subscription: ForumSubscriptionSummary;
	}>;
}

// ---- Search ---------------------------------------------------------------

/**
 * POST /api/community/search — FTS5 over threads + comments + listings.
 * Rate 30/min/IP. Zie brief-05 §2.2 voor details.
 */
export interface SearchRequest {
	/** 2-200 chars. */
	q: string;
	/** Default: alle 3 types. */
	types?: Array<"thread" | "comment" | "listing">;
	categoryId?: number;
	country?: Country;
	page?: number;
}

export type SearchResultHit =
	| { type: "thread"; thread: ForumThreadSummary; snippet: string }
	| { type: "comment"; comment: ForumComment; thread: ForumThreadSummary; snippet: string }
	| {
			type: "listing";
			listing: import("../classifieds/types").ClassifiedsListingSummary;
			snippet: string;
	  };

export interface SearchResponse {
	results: SearchResultHit[];
	pagination: Pagination;
}

// ---- Reports & Moderation -------------------------------------------------

/** POST /api/community/reports — rapporteer content. 1 report per user per target. */
export interface CreateReportRequest {
	targetType: "thread" | "comment" | "listing" | "user_profile";
	targetId: number;
	reason: ReportReason;
	/** Verplicht als reason='other'. Max 1000 chars. */
	details?: string;
	/** ALTCHA-solution, voor reports altijd verplicht ongeacht trust-level. */
	altchaSolution: string;
}

export type CreateReportResponse = ApiResult<{
	reportId: number;
	/** true als dit 2e report was → target automatisch naar `under_review`. */
	targetWentUnderReview: boolean;
}>;

/**
 * GET /api/admin/community/reports?status=open
 * Mod/admin-only. Bevat target-snapshot voor beslis-context.
 */
export interface ModQueueEntry {
	report: ContentReport;
	/** Snapshot van target-content ten tijde van report (voorkomt mod-forensics bij edits). */
	targetSnapshot: {
		type: "thread" | "comment" | "listing" | "user_profile";
		title?: string;
		body?: string;
		url?: string | null;
	};
	reporterName?: string | null;
	targetAuthorName?: string | null;
	/** Hoeveel reports staan er totaal open tegen dit target? */
	openReportCount: number;
}

export interface ModQueueResponse {
	reports: ModQueueEntry[];
	pagination: Pagination;
}

/** POST /api/admin/community/reports/[id]/resolve — mod-beslissing. */
export interface ResolveReportRequest {
	/** Eindstatus van het report. */
	resolution: Extract<ReportStatus, "resolved_ok" | "resolved_hidden" | "dismissed">;
	/** Welke target-actie begeleidt deze resolutie. */
	action:
		| Extract<
				ModerationAction,
				"hide" | "lock" | "archive" | "warn_user" | "suspend_user" | "close_listing" | "unhide"
		  >
		| "no_action";
	/** NL-tekst, verplicht bij alles behalve `no_action` / `dismissed`. Publiek. */
	publicReason?: string;
	/** Privé-notities voor mods, nooit publiek. */
	internalNotes?: string;
}

export type ResolveReportResponse = ApiResult<{
	report: ContentReport;
	logEntryId: number;
}>;

/**
 * GET /api/community/moderation-log?page=1
 * Publiek leesbaar, zonder resolution_notes of reporter-info.
 */
export interface ModerationLogResponse {
	entries: ModerationLogEntry[];
	pagination: Pagination;
}

// ---- Notifications --------------------------------------------------------

/** GET /api/community/notification-preferences — matrix + digest + telegram-status. */
export interface NotificationPreferencesResponse {
	preferences: NotificationPreferenceMatrix;
}

/** PATCH /api/community/notification-preferences — bulk-update. */
export interface UpdateNotificationPreferencesRequest {
	/**
	 * Partial updates. Channels × events die niet meegestuurd zijn blijven
	 * zoals ze waren. Rate-limit 10/min.
	 */
	updates: Array<{
		channel: NotificationChannel;
		eventType: NotificationEventType;
		enabled: boolean;
	}>;
	/** Optioneel: nieuwe globale digest-frequentie. */
	digestFrequency?: DigestFrequency;
}

export type UpdateNotificationPreferencesResponse = ApiResult<{
	preferences: NotificationPreferenceMatrix;
}>;

// ---- Onboarding -----------------------------------------------------------

/** GET /api/community/onboarding-state */
export interface OnboardingStateResponse {
	state: UserOnboardingState;
	/** Hulpdata voor stap 2 (profiel-gaps) — percentages en missende velden. */
	profileCompleteness?: {
		percentage: number;
		gaps: Array<{ field: string; label: string; fixUrl: string }>;
	};
	/** Hulpdata voor stap 3 — aanbevolen categorieën o.b.v. branche. */
	recommendedCategories?: ForumCategory[];
}

/** POST /api/community/onboarding-state/advance — markeer stap als voltooid. */
export interface AdvanceOnboardingRequest {
	/** De stap die zojuist is afgerond. */
	step: OnboardingStep;
	/** Expliciet skippen van volledige onboarding. */
	skip?: boolean;
	/**
	 * Step-specifieke payload:
	 * - stap `subscribe`: `{ categoryIds: number[], preferences?: NotificationPreferenceMatrix }`
	 * - stap `profiel_aanvullen`: `{ updated: boolean }`
	 * - overige: leeg object.
	 */
	payload?: Record<string, unknown>;
}

export type AdvanceOnboardingResponse = ApiResult<{
	state: UserOnboardingState;
	/** De volgende stap waar gebruiker naartoe moet. Null als `klaar`. */
	nextStep: OnboardingStep | null;
}>;

// ---------------------------------------------------------------------------
// Error codes — unie van alle community error codes uit brief-05 §5
// ---------------------------------------------------------------------------

/**
 * Alle mogelijke error-codes die community-endpoints kunnen retourneren.
 * Bron: brief-05 §5. Nieuwe codes hier toevoegen en tegelijk in
 * `src/lib/community/errors.ts` de bijbehorende http/user/dev/tag invullen.
 */
export type ForumErrorCode =
	// VALIDATION
	| "E_VALIDATION_FAILED"
	| "E_TITLE_TOO_SHORT"
	| "E_BODY_TOO_SHORT"
	| "E_BODY_TOO_LONG"
	| "E_INVALID_EMOJI"
	| "E_ALTCHA_FAILED"
	| "E_HONEYPOT_TRIGGERED"
	// AUTH
	| "E_AUTH_REQUIRED"
	| "E_ACCOUNT_SUSPENDED"
	| "E_ACCOUNT_DELETED"
	| "E_CSRF_INVALID_ORIGIN"
	// RATE_LIMIT
	| "E_FORUM_RATE_LIMIT"
	| "E_REPORT_RATE_LIMIT"
	| "E_LISTING_RATE_LIMIT"
	| "E_GLOBAL_BURST_LIMIT"
	// POLICY
	| "E_TRUST_LEVEL_TOO_LOW"
	| "E_POLICY_URLS_BLOCKED"
	| "E_POLICY_COUNTRY"
	| "E_POLICY_ANONYMOUS_DENIED"
	| "E_POLICY_PRICE_GATE"
	// CONFLICT
	| "E_FORUM_DUPLICATE_THREAD"
	| "E_REACTION_ALREADY"
	| "E_REPORT_DUPLICATE"
	| "E_THREAD_LOCKED"
	| "E_LISTING_EXPIRED"
	// NOT_FOUND / GONE
	| "E_FORUM_THREAD_NOT_FOUND"
	| "E_FORUM_THREAD_DELETED"
	| "E_COMMENT_NOT_FOUND"
	| "E_LISTING_NOT_FOUND"
	| "E_USER_NOT_MENTIONED"
	| "E_CATEGORY_NOT_FOUND"
	// ABUSE / SPAM
	| "E_FORUM_SPAM_SUSPECTED"
	| "E_CONTENT_HIDDEN_BY_MOD"
	// SERVER
	| "E_SERVER_ERROR"
	| "E_TELEGRAM_UNAVAILABLE"
	| "E_FTS_INDEX_UNAVAILABLE";

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

/**
 * Sort threads voor een category-detail list. Pinned altijd bovenaan, daarna
 * `published` op `lastActivityAt` DESC, daarna `archived`/`locked` onderaan.
 * `hidden` en `under_review` worden nooit in publieke lijsten getoond — die
 * hoor je vooraf te filteren.
 *
 * Analogie met roadmap `sortRoadmapItems()`: push-ended-states naar beneden.
 */
export function sortThreads(threads: ForumThreadSummary[]): ForumThreadSummary[] {
	const TERMINAL: Partial<Record<ThreadStatus, number>> = {
		archived: 1,
		locked: 2,
	};
	return [...threads].sort((a, b) => {
		// Pinned first
		const aPin = a.isPinned ? 0 : 1;
		const bPin = b.isPinned ? 0 : 1;
		if (aPin !== bPin) return aPin - bPin;
		// Terminal states last
		const aTerm = TERMINAL[a.status] ?? 0;
		const bTerm = TERMINAL[b.status] ?? 0;
		if (aTerm !== bTerm) return aTerm - bTerm;
		// Then by last activity DESC
		if (b.lastActivityAt !== a.lastActivityAt) return b.lastActivityAt - a.lastActivityAt;
		// Stable tie-breaker
		return a.title.localeCompare(b.title, "nl");
	});
}

/**
 * True als een user met given trust-level mag posten in given category
 * (combineert country-scope + min-trust-level). Laat de individuele
 * rate-limit-check expliciet buiten beschouwing — die draait in de handler.
 */
export function canPostInCategory(
	category: Pick<ForumCategory, "countryScope" | "minTrustLevel">,
	user: { country?: Country | null; trustLevel: TrustLevel },
): boolean {
	if (user.trustLevel < category.minTrustLevel) return false;
	if (category.countryScope === "all") return true;
	return user.country === category.countryScope;
}

/**
 * True als een comment in response bovenaan in de UI gerendeerd mag worden.
 * Verbergt `hidden` + `under_review` voor niet-mods; mods krijgen alles via
 * aparte admin-endpoint.
 */
export function isCommentPublic(comment: Pick<ForumComment, "status" | "deletedAt">): boolean {
	if (comment.deletedAt) return false;
	return comment.status === "published" || comment.status === "edited";
}

/**
 * Default notification preferences-matrix voor een nieuwe user, per
 * brief-05 §1.12. Alle 13 events × 3 channels expliciet gezet.
 *
 * - `in_app`: alles ON (deze gebruiker opent de UI zelf, geen friction)
 * - `email`: alleen echt relevante events + weekly-digest
 * - `telegram`: alles OFF tot gebruiker Telegram koppelt + events opt-in
 *
 * @note `digest_daily` en `digest_weekly` staan in de matrix ondanks dat ze
 * delivery-modes zijn — simpelweg om DB-completeness te waarborgen. De UI
 * verbergt deze twee rijen in het events-grid; digest-frequentie zit in
 * `digestFrequency`.
 */
export function defaultNotificationMatrix(): NotificationPreferenceMatrix {
	const emailOn: NotificationEventType[] = [
		"mention",
		"reply_to_thread",
		"reply_to_comment",
		"report_resolved",
		"listing_contact",
		"listing_expiring",
		"digest_weekly",
	];
	const matrix = {} as Record<NotificationEventType, Record<NotificationChannel, boolean>>;
	for (const event of NOTIFICATION_EVENT_TYPES) {
		matrix[event] = {
			in_app: true,
			email: emailOn.includes(event),
			telegram: false,
		};
	}
	return {
		preferences: matrix,
		digestFrequency: "weekly",
		telegramLinked: false,
	};
}

/**
 * Bepaal volgende onboarding-stap in de lineaire flow. `klaar` is het eindpunt
 * (returns `null`), `skipped` idem (kruislingse afbraak, niet in deze helper).
 */
export function nextOnboardingStep(current: OnboardingStep): OnboardingStep | null {
	const idx = ONBOARDING_STEPS.indexOf(current);
	if (idx === -1) return null;
	const next = ONBOARDING_STEPS[idx + 1];
	return next ?? null;
}
