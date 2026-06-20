import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Setting up all tables...\n");

// --- Core tables (originally created by drizzle-kit push, now self-contained) ---

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    parent_id INTEGER REFERENCES categories(id),
    description TEXT,
    icon TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  )
`);
console.log("[ok] categories table");

db.exec(`
  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
  )
`);
console.log("[ok] tags table");

db.exec(`
  CREATE TABLE IF NOT EXISTS articles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT,
    content TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT 'Richard Theuws',
    category TEXT NOT NULL,
    featured_image TEXT,
    published_at INTEGER,
    meta_description TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] articles table");

db.exec(`
  CREATE TABLE IF NOT EXISTS subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    token TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL
  )
`);
console.log("[ok] subscribers table");

// --- Double opt-in migration (AVG art. 5 lid 1 sub a) ---
// Add name, gemeente, confirm_token, confirmed_at, unsubscribed_at columns if missing.
// Existing 'active' subscribers (pre-double-opt-in era) get confirmed_at = created_at
// so they are NOT dropped from the newsletter query. They gave consent via the old
// single-opt-in flow, which is grandfathered in.
try {
	db.exec("ALTER TABLE subscribers ADD COLUMN name TEXT");
	console.log("[ok] name column added to subscribers");
} catch {
	console.log("[skip] name column already exists on subscribers");
}
try {
	db.exec("ALTER TABLE subscribers ADD COLUMN gemeente TEXT");
	console.log("[ok] gemeente column added to subscribers");
} catch {
	console.log("[skip] gemeente column already exists on subscribers");
}
try {
	db.exec("ALTER TABLE subscribers ADD COLUMN unsubscribed_at INTEGER");
	console.log("[ok] unsubscribed_at column added to subscribers");
} catch {
	console.log("[skip] unsubscribed_at column already exists on subscribers");
}
try {
	db.exec("ALTER TABLE subscribers ADD COLUMN confirm_token TEXT");
	console.log("[ok] confirm_token column added to subscribers");
} catch {
	console.log("[skip] confirm_token column already exists on subscribers");
}
try {
	db.exec("ALTER TABLE subscribers ADD COLUMN confirmed_at INTEGER");
	console.log("[ok] confirmed_at column added to subscribers");

	// Only runs on the first migration pass (when column was just added):
	// backfill confirmed_at for existing active subscribers so newsletter.ts
	// query (status='active' AND confirmed_at IS NOT NULL) keeps them in.
	const result = db
		.prepare(
			"UPDATE subscribers SET confirmed_at = created_at WHERE status = 'active' AND confirmed_at IS NULL",
		)
		.run();
	console.log(`[ok] backfilled confirmed_at for ${result.changes} existing active subscribers`);
} catch {
	console.log("[skip] confirmed_at column already exists on subscribers");
}

// Index on confirm_token for fast lookup in bevestigen route
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_subscribers_confirm_token ON subscribers(confirm_token) WHERE confirm_token IS NOT NULL",
);
console.log("[ok] subscribers confirm_token index");

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )
`);
console.log("[ok] admin_users table");

// --- Additional core tables (need profile_users first, defined below) ---

// Associations table
db.exec(`
  CREATE TABLE IF NOT EXISTS associations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    url TEXT,
    description TEXT NOT NULL,
    location TEXT NOT NULL,
    section TEXT NOT NULL,
    logo_url TEXT,
    contact_phone TEXT,
    contact_name TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] associations table");

// Gemeenten table
db.exec(`
  CREATE TABLE IF NOT EXISTS gemeenten (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    province TEXT NOT NULL,
    country TEXT NOT NULL,
    description TEXT NOT NULL,
    dorpen TEXT NOT NULL,
    contact_phone TEXT,
    contact_name TEXT,
    website TEXT,
    logo_url TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] gemeenten table");

// Profile users table
db.exec(`
  CREATE TABLE IF NOT EXISTS profile_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] profile_users table");

// Businesses table (needs profile_users for claimed_by FK)
db.exec(`
  CREATE TABLE IF NOT EXISTS businesses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    kvk TEXT,
    btw TEXT,
    contact_person TEXT,
    email TEXT,
    phone TEXT,
    website TEXT,
    street TEXT,
    city TEXT,
    postal_code TEXT,
    province TEXT,
    lat REAL,
    lng REAL,
    short_description TEXT,
    long_description TEXT,
    logo_url TEXT,
    image_urls TEXT DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    approved_at INTEGER,
    claimed_by INTEGER REFERENCES profile_users(id),
    self_registered INTEGER NOT NULL DEFAULT 0
  )
`);
console.log("[ok] businesses table");

// Business categories junction table
db.exec(`
  CREATE TABLE IF NOT EXISTS business_categories (
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    PRIMARY KEY (business_id, category_id)
  )
`);
console.log("[ok] business_categories table");

// Business tags junction table
db.exec(`
  CREATE TABLE IF NOT EXISTS business_tags (
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (business_id, tag_id)
  )
`);
console.log("[ok] business_tags table");

// Claims table
db.exec(`
  CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    claimant_id INTEGER NOT NULL REFERENCES profile_users(id),
    status TEXT NOT NULL DEFAULT 'pending',
    verification_method TEXT,
    verification_token TEXT,
    verification_data TEXT,
    admin_notes TEXT,
    requested_at INTEGER NOT NULL,
    verified_at INTEGER,
    decided_at INTEGER,
    decided_by INTEGER REFERENCES admin_users(id),
    management_type TEXT DEFAULT 'owner',
    client_email TEXT,
    client_notified_at INTEGER,
    client_objection INTEGER DEFAULT 0
  )
`);
console.log("[ok] claims table");

// Messages table
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    claim_id INTEGER,
    direction TEXT NOT NULL DEFAULT 'outgoing',
    subject TEXT,
    body TEXT NOT NULL,
    template_id TEXT,
    whatsapp_sent INTEGER NOT NULL DEFAULT 0,
    sender_email TEXT,
    recipient_email TEXT,
    html_body TEXT,
    email_sent INTEGER NOT NULL DEFAULT 0,
    read_at INTEGER,
    created_by INTEGER,
    created_at INTEGER NOT NULL
  )
`);
console.log("[ok] messages table");

// Message templates table
db.exec(`
  CREATE TABLE IF NOT EXISTS message_templates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] message_templates table");

// Profile edit history table
db.exec(`
  CREATE TABLE IF NOT EXISTS profile_edit_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    field_name TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    created_at INTEGER NOT NULL
  )
`);
console.log("[ok] profile_edit_history table");

// Entity news table
db.exec(`
  CREATE TABLE IF NOT EXISTS entity_news (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    content TEXT NOT NULL,
    image_url TEXT,
    published_at INTEGER,
    created_by INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] entity_news table");

// Events table
db.exec(`
  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    location TEXT,
    lat REAL,
    lng REAL,
    start_date INTEGER NOT NULL,
    end_date INTEGER,
    image_url TEXT,
    website_url TEXT,
    status TEXT NOT NULL DEFAULT 'published',
    created_by INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] events table");

// --- Raw SQLite tables (not in Drizzle schema) ---

// Profile sessions
db.exec(`
  CREATE TABLE IF NOT EXISTS profile_sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_profile_sessions_expires ON profile_sessions(expires_at)");
console.log("[ok] profile_sessions table");

// Login attempts rate limiting
db.exec(`
  CREATE TABLE IF NOT EXISTS profile_login_attempts (
    phone TEXT NOT NULL,
    attempted_at INTEGER NOT NULL DEFAULT (unixepoch()),
    success INTEGER NOT NULL DEFAULT 0
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_login_attempts_phone ON profile_login_attempts(phone, attempted_at)",
);
console.log("[ok] profile_login_attempts table");

// Page views analytics
db.exec(`
  CREATE TABLE IF NOT EXISTS page_views (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL,
    entity_type TEXT,
    entity_id INTEGER,
    referrer TEXT,
    device_type TEXT,
    language TEXT,
    session_hash TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_path ON page_views(path)");
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_entity ON page_views(entity_type, entity_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_created ON page_views(created_at)");
db.exec("CREATE INDEX IF NOT EXISTS idx_page_views_session ON page_views(session_hash)");
console.log("[ok] page_views table");

// Search queries
db.exec(`
  CREATE TABLE IF NOT EXISTS search_queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query TEXT NOT NULL,
    result_count INTEGER DEFAULT 0,
    source TEXT DEFAULT 'instant',
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_search_queries_created ON search_queries(created_at)");
console.log("[ok] search_queries table");

// Daily analytics aggregation
db.exec(`
  CREATE TABLE IF NOT EXISTS analytics_daily (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL UNIQUE,
    total_views INTEGER DEFAULT 0,
    unique_sessions INTEGER DEFAULT 0,
    business_views INTEGER DEFAULT 0,
    search_count INTEGER DEFAULT 0,
    top_pages TEXT,
    top_referrers TEXT,
    device_breakdown TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_analytics_daily_date ON analytics_daily(date)");
console.log("[ok] analytics_daily table");

// Search Console / Bing daily search-analytics (provider-discriminated). Zie src/lib/gsc-client.ts.
db.exec(`
  CREATE TABLE IF NOT EXISTS gsc_queries_daily (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL DEFAULT 'gsc',
    date TEXT NOT NULL,
    query TEXT NOT NULL,
    clicks INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    ctr REAL NOT NULL DEFAULT 0,
    position REAL NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS uq_gsc_queries_daily ON gsc_queries_daily(provider, date, query)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_gsc_queries_date ON gsc_queries_daily(provider, date)");
console.log("[ok] gsc_queries_daily table");

db.exec(`
  CREATE TABLE IF NOT EXISTS gsc_pages_daily (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL DEFAULT 'gsc',
    date TEXT NOT NULL,
    page TEXT NOT NULL,
    clicks INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    ctr REAL NOT NULL DEFAULT 0,
    position REAL NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS uq_gsc_pages_daily ON gsc_pages_daily(provider, date, page)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_gsc_pages_date ON gsc_pages_daily(provider, date)");
console.log("[ok] gsc_pages_daily table");

db.exec(`
  CREATE TABLE IF NOT EXISTS gsc_totals_daily (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL DEFAULT 'gsc',
    date TEXT NOT NULL,
    clicks INTEGER NOT NULL DEFAULT 0,
    impressions INTEGER NOT NULL DEFAULT 0,
    ctr REAL NOT NULL DEFAULT 0,
    position REAL NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS uq_gsc_totals_daily ON gsc_totals_daily(provider, date)",
);
console.log("[ok] gsc_totals_daily table");

db.exec(`
  CREATE TABLE IF NOT EXISTS gsc_ingest_state (
    provider TEXT PRIMARY KEY,
    last_run_at INTEGER,
    last_status TEXT,
    last_message TEXT,
    last_data_date TEXT
  )
`);
console.log("[ok] gsc_ingest_state table");

// Add email column to profile_users if not exists
try {
	db.exec("ALTER TABLE profile_users ADD COLUMN email TEXT");
	console.log("[ok] email column added to profile_users");
} catch {
	console.log("[skip] email column already exists on profile_users");
}

// Password reset codes
db.exec(`
  CREATE TABLE IF NOT EXISTS password_reset_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_reset_codes_phone ON password_reset_codes(phone, expires_at)",
);
console.log("[ok] password_reset_codes table");

// Newsletter campaigns table
db.exec(`
  CREATE TABLE IF NOT EXISTS newsletter_campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL,
    body_html TEXT NOT NULL,
    body_text TEXT,
    status TEXT NOT NULL DEFAULT 'draft',
    total_recipients INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    started_at INTEGER,
    completed_at INTEGER,
    created_by INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] newsletter_campaigns table");

// Newsletter sends table
db.exec(`
  CREATE TABLE IF NOT EXISTS newsletter_sends (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER NOT NULL REFERENCES newsletter_campaigns(id) ON DELETE CASCADE,
    subscriber_id INTEGER NOT NULL REFERENCES subscribers(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending',
    sent_at INTEGER,
    error TEXT,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_newsletter_sends_campaign ON newsletter_sends(campaign_id, status)",
);
console.log("[ok] newsletter_sends table");

// Add email_sent, sender_email, html_body columns to messages if not exists
try {
	db.exec("ALTER TABLE messages ADD COLUMN email_sent INTEGER NOT NULL DEFAULT 0");
	console.log("[ok] email_sent column added to messages");
} catch {
	console.log("[skip] email_sent column already exists on messages");
}
try {
	db.exec("ALTER TABLE messages ADD COLUMN sender_email TEXT");
	console.log("[ok] sender_email column added to messages");
} catch {
	console.log("[skip] sender_email column already exists on messages");
}
try {
	db.exec("ALTER TABLE messages ADD COLUMN html_body TEXT");
	console.log("[ok] html_body column added to messages");
} catch {
	console.log("[skip] html_body column already exists on messages");
}

// Add claimed_by column to businesses if not exists
try {
	db.exec("ALTER TABLE businesses ADD COLUMN claimed_by INTEGER");
	console.log("[ok] claimed_by column added to businesses");
} catch {
	console.log("[skip] claimed_by column already exists");
}

// Add claimed_by, feed_url, feed_type columns to associations
try {
	db.exec("ALTER TABLE associations ADD COLUMN claimed_by INTEGER");
	console.log("[ok] claimed_by column added to associations");
} catch {
	console.log("[skip] claimed_by column already exists on associations");
}
try {
	db.exec("ALTER TABLE associations ADD COLUMN feed_url TEXT");
	console.log("[ok] feed_url column added to associations");
} catch {
	console.log("[skip] feed_url column already exists on associations");
}
try {
	db.exec("ALTER TABLE associations ADD COLUMN feed_type TEXT");
	console.log("[ok] feed_type column added to associations");
} catch {
	console.log("[skip] feed_type column already exists on associations");
}

// Add claimed_by column to gemeenten
try {
	db.exec("ALTER TABLE gemeenten ADD COLUMN claimed_by INTEGER");
	console.log("[ok] claimed_by column added to gemeenten");
} catch {
	console.log("[skip] claimed_by column already exists on gemeenten");
}

// Add self_registered column to businesses
try {
	db.exec("ALTER TABLE businesses ADD COLUMN self_registered INTEGER DEFAULT 0");
	console.log("[ok] self_registered column added to businesses");
} catch {
	console.log("[skip] self_registered column already exists on businesses");
}

// Add consented_at column to businesses (AVG art. 7 lid 1 — aantoonbare toestemming)
try {
	db.exec("ALTER TABLE businesses ADD COLUMN consented_at INTEGER");
	console.log("[ok] consented_at column added to businesses");
} catch {
	console.log("[skip] consented_at column already exists on businesses");
}

// Add consented_at column to profile_users (AVG art. 7 lid 1 — aantoonbare toestemming)
try {
	db.exec("ALTER TABLE profile_users ADD COLUMN consented_at INTEGER");
	console.log("[ok] consented_at column added to profile_users");
} catch {
	console.log("[skip] consented_at column already exists on profile_users");
}

// Add gemeente gids columns
const gemeenteGidsCols = [
	"population INTEGER",
	"town_hall_address TEXT",
	"town_hall_phone TEXT",
	"town_hall_email TEXT",
	"business_parks TEXT",
	"associations TEXT",
	"highlights TEXT",
	"sectors TEXT",
	"transport TEXT",
	"regional_cooperation TEXT",
];
for (const col of gemeenteGidsCols) {
	const colName = col.split(" ")[0];
	try {
		db.exec(`ALTER TABLE gemeenten ADD COLUMN ${col}`);
		console.log(`[ok] ${colName} column added to gemeenten`);
	} catch {
		console.log(`[skip] ${colName} column already exists on gemeenten`);
	}
}

// Add cost_type, cost_description, event_type, is_external, external_url, gemeente_slug to events
try {
	db.exec("ALTER TABLE events ADD COLUMN cost_type TEXT DEFAULT 'unknown'");
	console.log("[ok] cost_type column added to events");
} catch {
	console.log("[skip] cost_type column already exists on events");
}
try {
	db.exec("ALTER TABLE events ADD COLUMN cost_description TEXT");
	console.log("[ok] cost_description column added to events");
} catch {
	console.log("[skip] cost_description column already exists on events");
}
try {
	db.exec("ALTER TABLE events ADD COLUMN event_type TEXT DEFAULT 'overig'");
	console.log("[ok] event_type column added to events");
} catch {
	console.log("[skip] event_type column already exists on events");
}
try {
	db.exec("ALTER TABLE events ADD COLUMN is_external INTEGER NOT NULL DEFAULT 0");
	console.log("[ok] is_external column added to events");
} catch {
	console.log("[skip] is_external column already exists on events");
}
try {
	db.exec("ALTER TABLE events ADD COLUMN external_url TEXT");
	console.log("[ok] external_url column added to events");
} catch {
	console.log("[skip] external_url column already exists on events");
}
try {
	db.exec("ALTER TABLE events ADD COLUMN gemeente_slug TEXT");
	console.log("[ok] gemeente_slug column added to events");
} catch {
	console.log("[skip] gemeente_slug column already exists on events");
}

// Add status, is_external, external_url to entity_news
try {
	db.exec("ALTER TABLE entity_news ADD COLUMN status TEXT NOT NULL DEFAULT 'published'");
	console.log("[ok] status column added to entity_news");
} catch {
	console.log("[skip] status column already exists on entity_news");
}
try {
	db.exec("ALTER TABLE entity_news ADD COLUMN is_external INTEGER NOT NULL DEFAULT 0");
	console.log("[ok] is_external column added to entity_news");
} catch {
	console.log("[skip] is_external column already exists on entity_news");
}
try {
	db.exec("ALTER TABLE entity_news ADD COLUMN external_url TEXT");
	console.log("[ok] external_url column added to entity_news");
} catch {
	console.log("[skip] external_url column already exists on entity_news");
}

// Feed sources table
db.exec(`
  CREATE TABLE IF NOT EXISTS feed_sources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    feed_type TEXT NOT NULL,
    entity_type TEXT,
    entity_id INTEGER,
    status TEXT NOT NULL DEFAULT 'active',
    last_fetched_at INTEGER,
    last_error TEXT,
    fetch_interval_minutes INTEGER NOT NULL DEFAULT 360,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] feed_sources table");

// Feed items table
db.exec(`
  CREATE TABLE IF NOT EXISTS feed_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    feed_source_id INTEGER NOT NULL REFERENCES feed_sources(id) ON DELETE CASCADE,
    external_id TEXT NOT NULL,
    external_url TEXT,
    title TEXT NOT NULL,
    description TEXT,
    content TEXT,
    image_url TEXT,
    published_at INTEGER,
    event_start_date INTEGER,
    event_end_date INTEGER,
    event_location TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    approved_by INTEGER,
    decided_at INTEGER,
    target_type TEXT,
    target_id INTEGER,
    raw_data TEXT,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS idx_feed_items_dedup ON feed_items(feed_source_id, external_id)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_feed_items_status ON feed_items(status)");
console.log("[ok] feed_items table");

// Add title_signature column to feed_items (cross-source duplicate detection).
// Idempotent: PRAGMA table_info gives us the existing columns so we only run
// the ALTER + backfill on the very first migration pass. Backfill is in JS
// (mirrors makeTitleSignature() in src/lib/feeds/dedupe.ts) — een pure-SQL
// variant met geneste REPLACE-calls brak de SQLite-parser, zie commit d72f2e6.
const feedItemCols = db.prepare("PRAGMA table_info(feed_items)").all() as Array<{ name: string }>;
const hasTitleSignature = feedItemCols.some((c) => c.name === "title_signature");
if (!hasTitleSignature) {
	db.exec("ALTER TABLE feed_items ADD COLUMN title_signature TEXT NOT NULL DEFAULT ''");
	console.log("[ok] title_signature column added to feed_items");

	// One-time backfill in JS (mirrors makeTitleSignature() in src/lib/feeds/dedupe.ts).
	// Pure-SQL backfill with 30+ nested REPLACE is fragile in SQLite parser; JS is portable.
	const rows = db
		.prepare("SELECT id, title FROM feed_items WHERE title_signature = ''")
		.all() as Array<{ id: number; title: string | null }>;
	const updateStmt = db.prepare("UPDATE feed_items SET title_signature = ? WHERE id = ?");
	const tx = db.transaction((items: Array<{ id: number; title: string | null }>) => {
		for (const item of items) {
			const sig = (item.title ?? "")
				.toLowerCase()
				.replace(/[\p{P}\p{S}\s]/gu, "")
				.slice(0, 60);
			updateStmt.run(sig, item.id);
		}
	});
	tx(rows);
	console.log(`[ok] backfilled title_signature for ${rows.length} feed_items`);
} else {
	console.log("[skip] title_signature column already exists on feed_items");
}

db.exec("CREATE INDEX IF NOT EXISTS idx_feed_items_title_sig ON feed_items(title_signature)");
console.log("[ok] feed_items title_signature index");

// Update feed interval from 6-hourly to weekly for all sources
db.exec(
	"UPDATE feed_sources SET fetch_interval_minutes = 10080 WHERE fetch_interval_minutes = 360",
);
console.log("[ok] feed_sources interval updated to weekly");

// Events composite index for filtering
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_events_filters ON events(status, start_date, gemeente_slug, event_type, cost_type)",
);
console.log("[ok] events filter index");

// Admin password reset codes
db.exec(`
  CREATE TABLE IF NOT EXISTS admin_reset_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_admin_reset_codes_username ON admin_reset_codes(username, expires_at)",
);
console.log("[ok] admin_reset_codes table");

// Add filter_keywords column to feed_sources
try {
	db.exec("ALTER TABLE feed_sources ADD COLUMN filter_keywords TEXT");
	console.log("[ok] filter_keywords column added to feed_sources");
} catch {
	console.log("[skip] filter_keywords column already exists on feed_sources");
}

// Add target_type column to feed_sources (override auto-detection of event/news)
try {
	db.exec("ALTER TABLE feed_sources ADD COLUMN target_type TEXT");
	console.log("[ok] target_type column added to feed_sources");
} catch {
	console.log("[skip] target_type column already exists on feed_sources");
}

// Add enable_og_image_fallback column to feed_sources (opt-in HTML scraping
// for og:image when RSS/Atom doesn't supply an image). Default 0 (off) to
// preserve existing behaviour and avoid hitting external sites unexpectedly.
try {
	db.exec(
		"ALTER TABLE feed_sources ADD COLUMN enable_og_image_fallback INTEGER NOT NULL DEFAULT 0",
	);
	console.log("[ok] enable_og_image_fallback column added to feed_sources");
} catch {
	console.log("[skip] enable_og_image_fallback column already exists on feed_sources");
}

// consecutive_errors counter — fixt het pre-existing bug waarbij
// MAX_CONSECUTIVE_ERRORS=5 nooit bereikt werd (oude logica was
// `(lastError ? 1 : 0) + 1` → max 2). Auto-pause naar status=error werkt
// nu na 5 opeenvolgende fetch-failures, reset op success.
try {
	db.exec("ALTER TABLE feed_sources ADD COLUMN consecutive_errors INTEGER NOT NULL DEFAULT 0");
	console.log("[ok] consecutive_errors column added to feed_sources");
} catch {
	console.log("[skip] consecutive_errors column already exists on feed_sources");
}

// Add management_type, client_email, client_notified_at, client_objection to claims
try {
	db.exec("ALTER TABLE claims ADD COLUMN management_type TEXT DEFAULT 'owner'");
	console.log("[ok] management_type column added to claims");
} catch {
	console.log("[skip] management_type column already exists on claims");
}
try {
	db.exec("ALTER TABLE claims ADD COLUMN client_email TEXT");
	console.log("[ok] client_email column added to claims");
} catch {
	console.log("[skip] client_email column already exists on claims");
}
try {
	db.exec("ALTER TABLE claims ADD COLUMN client_notified_at INTEGER");
	console.log("[ok] client_notified_at column added to claims");
} catch {
	console.log("[skip] client_notified_at column already exists on claims");
}
try {
	db.exec("ALTER TABLE claims ADD COLUMN client_objection INTEGER DEFAULT 0");
	console.log("[ok] client_objection column added to claims");
} catch {
	console.log("[skip] client_objection column already exists on claims");
}

// Add traffic_source column to page_views (LLM traffic classification)
try {
	db.exec("ALTER TABLE page_views ADD COLUMN traffic_source TEXT DEFAULT 'direct'");
	console.log("[ok] traffic_source column added to page_views");
} catch {
	console.log("[skip] traffic_source column already exists on page_views");
}

// Add traffic_sources column to analytics_daily (JSON breakdown)
try {
	db.exec("ALTER TABLE analytics_daily ADD COLUMN traffic_sources TEXT");
	console.log("[ok] traffic_sources column added to analytics_daily");
} catch {
	console.log("[skip] traffic_sources column already exists on analytics_daily");
}

// Index on traffic_source for aggregation queries
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_page_views_traffic_source ON page_views(traffic_source, created_at)",
);
console.log("[ok] page_views traffic_source index");

// Conversations table (direct messaging between profile users / admin)
db.exec(`
  CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT NOT NULL,
    participant_one INTEGER NOT NULL,
    participant_two INTEGER NOT NULL,
    is_admin_thread INTEGER NOT NULL DEFAULT 0,
    last_message_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_conversations_participant_one ON conversations(participant_one)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_conversations_participant_two ON conversations(participant_two)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON conversations(last_message_at DESC)",
);
console.log("[ok] conversations table");

// Conversation messages table
db.exec(`
  CREATE TABLE IF NOT EXISTS conversation_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    read_at INTEGER,
    telegram_msg_id INTEGER,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_conversation_messages_conv ON conversation_messages(conversation_id, created_at)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_conversation_messages_sender ON conversation_messages(sender_id)",
);
console.log("[ok] conversation_messages table");

// Business reports table (report incorrect/closed/spam entities)
db.exec(`
  CREATE TABLE IF NOT EXISTS business_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    description TEXT,
    reporter_email TEXT,
    reporter_ip TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    admin_notes TEXT,
    telegram_msg_id INTEGER,
    resolved_at INTEGER,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_business_reports_entity ON business_reports(entity_type, entity_id)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_business_reports_status ON business_reports(status)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_business_reports_created ON business_reports(created_at DESC)",
);
console.log("[ok] business_reports table");

// Feedback table (bug reports, suggestions, questions)
db.exec(`
  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    description TEXT NOT NULL,
    reporter_email TEXT,
    page_url TEXT,
    user_agent TEXT,
    reporter_ip TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    admin_notes TEXT,
    telegram_msg_id INTEGER,
    created_at INTEGER NOT NULL
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status)");
db.exec("CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC)");
console.log("[ok] feedback table");

// Telegram links table (link profile user to Telegram chat)
db.exec(`
  CREATE TABLE IF NOT EXISTS telegram_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_user_id INTEGER NOT NULL UNIQUE REFERENCES profile_users(id) ON DELETE CASCADE,
    telegram_chat_id INTEGER NOT NULL,
    telegram_username TEXT,
    linked_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS idx_telegram_links_user ON telegram_links(profile_user_id)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_telegram_links_chat ON telegram_links(telegram_chat_id)");
console.log("[ok] telegram_links table");

// Telegram link tokens table (one-time tokens for linking)
db.exec(`
  CREATE TABLE IF NOT EXISTS telegram_link_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    profile_user_id INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS idx_telegram_link_tokens_token ON telegram_link_tokens(token)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_telegram_link_tokens_user ON telegram_link_tokens(profile_user_id)",
);
console.log("[ok] telegram_link_tokens table");

// Telegram reply contexts table (replaces in-memory emailReplyContext Map)
db.exec(`
  CREATE TABLE IF NOT EXISTS telegram_reply_contexts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_chat_id INTEGER NOT NULL,
    context_type TEXT NOT NULL,
    context_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_telegram_reply_contexts_chat ON telegram_reply_contexts(telegram_chat_id)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_telegram_reply_contexts_expires ON telegram_reply_contexts(expires_at)",
);
console.log("[ok] telegram_reply_contexts table");

// Magic claim tokens (one-click claim via email outreach)
db.exec(`
  CREATE TABLE IF NOT EXISTS magic_claim_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token TEXT NOT NULL UNIQUE,
    business_id INTEGER NOT NULL,
    email TEXT NOT NULL,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    expires_at INTEGER NOT NULL,
    used_at INTEGER,
    FOREIGN KEY (business_id) REFERENCES businesses(id)
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_magic_claim_tokens_token ON magic_claim_tokens(token)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_magic_claim_tokens_expires ON magic_claim_tokens(expires_at)",
);
console.log("[ok] magic_claim_tokens table");

// Press contacts table (media/press management)
db.exec(`
  CREATE TABLE IF NOT EXISTS press_contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization TEXT NOT NULL,
    contact_name TEXT,
    type TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    website TEXT,
    coverage_area TEXT,
    tier INTEGER NOT NULL DEFAULT 3,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    last_contacted_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_press_contacts_type ON press_contacts(type)");
db.exec("CREATE INDEX IF NOT EXISTS idx_press_contacts_tier ON press_contacts(tier)");
db.exec("CREATE INDEX IF NOT EXISTS idx_press_contacts_status ON press_contacts(status)");
console.log("[ok] press_contacts table");

// Press releases table
db.exec(`
  CREATE TABLE IF NOT EXISTS press_releases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    sent_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] press_releases table");

try {
	db.exec("ALTER TABLE press_releases ADD COLUMN image_url TEXT");
	console.log("[ok] image_url column added to press_releases");
} catch {
	console.log("[skip] image_url column already exists on press_releases");
}

// Press sends table (tracks each send to each contact)
db.exec(`
  CREATE TABLE IF NOT EXISTS press_sends (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    press_release_id INTEGER NOT NULL,
    press_contact_id INTEGER NOT NULL,
    sent_at INTEGER,
    status TEXT NOT NULL DEFAULT 'pending',
    response_notes TEXT,
    published_url TEXT,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (press_release_id) REFERENCES press_releases(id),
    FOREIGN KEY (press_contact_id) REFERENCES press_contacts(id)
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_press_sends_release ON press_sends(press_release_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_press_sends_contact ON press_sends(press_contact_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_press_sends_status ON press_sends(status)");
console.log("[ok] press_sends table");

// Outreach drafts — gepersonaliseerde mass-send per ontvanger (verenigingen, partners, ..).
// Unlike pressReleases (one content → many sends), each draft is a unique merged mail.
db.exec(`
  CREATE TABLE IF NOT EXISTS outreach_drafts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign TEXT NOT NULL,
    slug TEXT NOT NULL,
    association_id INTEGER,
    template_id TEXT NOT NULL,
    to_email TEXT NOT NULL,
    voornaam TEXT,
    subject_rendered TEXT NOT NULL,
    body_rendered TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    notes TEXT,
    response_notes TEXT,
    published_url TEXT,
    approved_at INTEGER,
    sent_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (association_id) REFERENCES associations(id)
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS idx_outreach_drafts_campaign_slug ON outreach_drafts(campaign, slug)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_outreach_drafts_status ON outreach_drafts(status)");
console.log("[ok] outreach_drafts table");

// Outreach backlinks — unified placed-link registry across all outreach channels.
// Hand-curated by Richard via /admin/outreach/backlinks.
db.exec(`
  CREATE TABLE IF NOT EXISTS outreach_backlinks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kind TEXT NOT NULL,
    campaign TEXT,
    source_draft_id INTEGER,
    source_press_send_id INTEGER,
    platform_name TEXT NOT NULL,
    backlink_url TEXT NOT NULL,
    target_url TEXT,
    anchor_text TEXT,
    rel_attribute TEXT NOT NULL DEFAULT 'unknown',
    placed_at INTEGER,
    verified_at INTEGER,
    status TEXT NOT NULL DEFAULT 'pending',
    performance_notes TEXT,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (source_draft_id) REFERENCES outreach_drafts(id)
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_outreach_backlinks_status ON outreach_backlinks(status)");
db.exec("CREATE INDEX IF NOT EXISTS idx_outreach_backlinks_kind ON outreach_backlinks(kind)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_outreach_backlinks_platform ON outreach_backlinks(platform_name)",
);
console.log("[ok] outreach_backlinks table");

// Outreach citations — directory/aggregator submissions tracker.
db.exec(`
  CREATE TABLE IF NOT EXISTS outreach_citations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform_name TEXT NOT NULL,
    platform_url TEXT,
    submission_url TEXT,
    submission_method TEXT NOT NULL DEFAULT 'form',
    submitted_data TEXT,
    status TEXT NOT NULL DEFAULT 'todo',
    submitted_at INTEGER,
    accepted_at INTEGER,
    live_at INTEGER,
    resulting_backlink_id INTEGER,
    notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (resulting_backlink_id) REFERENCES outreach_backlinks(id)
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_outreach_citations_status ON outreach_citations(status)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_outreach_citations_platform ON outreach_citations(platform_name)",
);
console.log("[ok] outreach_citations table");

// Outreach gastposts — gastpost-tracker voor externe publicatie-platforms.
// Status-flow: idea → drafting → ready → pitched → accepted → revisions → published (of rejected).
db.exec(`
  CREATE TABLE IF NOT EXISTS outreach_gastposts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform_name TEXT NOT NULL,
    platform_url TEXT,
    editor_name TEXT,
    editor_email TEXT,
    submission_url TEXT,
    article_title TEXT NOT NULL,
    article_excerpt TEXT,
    article_body TEXT,
    target_word_count INTEGER,
    anchor_text_planned TEXT,
    status TEXT NOT NULL DEFAULT 'idea',
    pitched_at INTEGER,
    accepted_at INTEGER,
    published_at INTEGER,
    published_url TEXT,
    resulting_backlink_id INTEGER,
    notes TEXT,
    revisions_count INTEGER NOT NULL DEFAULT 0,
    preview_token TEXT,
    preview_token_created_at INTEGER,
    preview_token_expires_at INTEGER,
    preview_views_count INTEGER NOT NULL DEFAULT 0,
    preview_last_viewed_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    FOREIGN KEY (resulting_backlink_id) REFERENCES outreach_backlinks(id)
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_outreach_gastposts_status ON outreach_gastposts(status)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_outreach_gastposts_platform ON outreach_gastposts(platform_name)",
);
// Preview-token index alleen aanmaken als kolom al bestaat. Bij fresh DBs
// wordt de kolom door bovenstaande CREATE TABLE meegenomen; bij bestaande
// DBs voegt scripts/migrate-add-preview-tokens-to-gastposts.ts de kolom +
// index toe.
const _gastpostCols = db.prepare("PRAGMA table_info(outreach_gastposts)").all() as Array<{
	name: string;
}>;
if (_gastpostCols.some((c) => c.name === "preview_token")) {
	db.exec(
		"CREATE UNIQUE INDEX IF NOT EXISTS idx_outreach_gastposts_preview_token ON outreach_gastposts(preview_token) WHERE preview_token IS NOT NULL",
	);
}
console.log("[ok] outreach_gastposts table");

// --- Performance indexes for frequently filtered columns ---

// businesses.status — filtered in nearly every query
db.exec("CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses(status)");
console.log("[ok] businesses status index");

// businesses.city — used for gemeente matching (often with LOWER())
db.exec("CREATE INDEX IF NOT EXISTS idx_businesses_city ON businesses(city)");
console.log("[ok] businesses city index");

// businesses(status, name) — composite for sorted listings (ORDER BY name WHERE status='active')
db.exec("CREATE INDEX IF NOT EXISTS idx_businesses_status_name ON businesses(status, name)");
console.log("[ok] businesses status+name composite index");

// entity_news(entity_type, published_at) — composite for news listing queries
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_entity_news_type_published ON entity_news(entity_type, published_at)",
);
console.log("[ok] entity_news type+published_at composite index");

// feed_items(target_type, status) — composite for news/event feed queries
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_feed_items_target_status ON feed_items(target_type, status)",
);
console.log("[ok] feed_items target_type+status composite index");

// business_categories foreign key indexes for JOIN performance
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_business_categories_business_id ON business_categories(business_id)",
);
console.log("[ok] business_categories business_id index");

db.exec(
	"CREATE INDEX IF NOT EXISTS idx_business_categories_category_id ON business_categories(category_id)",
);
console.log("[ok] business_categories category_id index");

// business_tags foreign key indexes for JOIN performance
db.exec("CREATE INDEX IF NOT EXISTS idx_business_tags_business_id ON business_tags(business_id)");
console.log("[ok] business_tags business_id index");

db.exec("CREATE INDEX IF NOT EXISTS idx_business_tags_tag_id ON business_tags(tag_id)");
console.log("[ok] business_tags tag_id index");

// --- Roadmap + survey system (v1.17+) ---

// Roadmap items: public list of planned/idea features, sortable by votes
db.exec(`
  CREATE TABLE IF NOT EXISTS roadmap_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    pillar TEXT NOT NULL,
    audience TEXT NOT NULL,
    complexity TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'idea',
    priority_order INTEGER NOT NULL DEFAULT 0,
    vote_count_cached INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_roadmap_items_status ON roadmap_items(status)");
db.exec("CREATE INDEX IF NOT EXISTS idx_roadmap_items_pillar ON roadmap_items(pillar)");
console.log("[ok] roadmap_items table");

// Roadmap votes: cookie-less (ip+ua+salt hash). Unique per (item, hash).
db.exec(`
  CREATE TABLE IF NOT EXISTS roadmap_votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    roadmap_item_id INTEGER NOT NULL REFERENCES roadmap_items(id) ON DELETE CASCADE,
    vote_type TEXT NOT NULL DEFAULT 'up',
    voter_hash TEXT NOT NULL,
    voter_email_hash TEXT,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS idx_roadmap_votes_item_voter ON roadmap_votes(roadmap_item_id, voter_hash)",
);
console.log("[ok] roadmap_votes table");

// Surveys definition
db.exec(`
  CREATE TABLE IF NOT EXISTS surveys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    starts_at INTEGER,
    ends_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);
console.log("[ok] surveys table");

// Survey questions
db.exec(`
  CREATE TABLE IF NOT EXISTS survey_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    question_type TEXT NOT NULL,
    question_text TEXT NOT NULL,
    required INTEGER NOT NULL DEFAULT 0,
    options_json TEXT,
    help_text TEXT
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_survey_questions_survey ON survey_questions(survey_id, position)",
);
console.log("[ok] survey_questions table");

// Survey responses (one per submission)
db.exec(`
  CREATE TABLE IF NOT EXISTS survey_responses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    survey_id INTEGER NOT NULL REFERENCES surveys(id) ON DELETE CASCADE,
    respondent_hash TEXT NOT NULL,
    respondent_email TEXT,
    user_agent_snippet TEXT,
    segments_json TEXT,
    started_at INTEGER,
    completed_at INTEGER,
    created_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_survey_responses_survey_completed ON survey_responses(survey_id, completed_at)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_survey_responses_hash ON survey_responses(survey_id, respondent_hash)",
);
console.log("[ok] survey_responses table");

// Survey answers (one per answered question per response)
db.exec(`
  CREATE TABLE IF NOT EXISTS survey_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    response_id INTEGER NOT NULL REFERENCES survey_responses(id) ON DELETE CASCADE,
    question_id INTEGER NOT NULL REFERENCES survey_questions(id) ON DELETE CASCADE,
    answer_text TEXT,
    answer_value INTEGER,
    answer_options_json TEXT
  )
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_survey_answers_response ON survey_answers(response_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_survey_answers_question ON survey_answers(question_id)");
console.log("[ok] survey_answers table");

// Character dismissals (per-visitor UI preferences for the floating character)
db.exec(`
  CREATE TABLE IF NOT EXISTS character_dismissals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    visitor_hash TEXT NOT NULL,
    page_path TEXT,
    dismissed_at INTEGER NOT NULL
  )
`);
db.exec(
	"CREATE UNIQUE INDEX IF NOT EXISTS idx_character_dismissals_visitor_path ON character_dismissals(visitor_hash, page_path)",
);
console.log("[ok] character_dismissals table");

// --- Community v1 — PRD brief-05 §1 + §9.1 migration order ---
//
// Order matters: extend existing tables first (profile_users, businesses,
// conversations), then create new tables in FK-dependency order. All CREATE
// TABLEs are idempotent via IF NOT EXISTS. ALTER TABLEs are wrapped in a
// PRAGMA table_info check so the script can run 3x without errors.

/** Helper: does column `col` exist on `table`? Idempotent ALTER TABLE guard. */
function hasColumn(table: string, col: string): boolean {
	const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
	return rows.some((r) => r.name === col);
}

// --- 1. Extend profile_users (country_code, trust_level, is_moderator) ---
if (!hasColumn("profile_users", "country_code")) {
	db.exec(
		"ALTER TABLE profile_users ADD COLUMN country_code TEXT NOT NULL DEFAULT 'nl' CHECK (country_code IN ('nl','be'))",
	);
	console.log("[ok] country_code column added to profile_users");
} else {
	console.log("[skip] country_code column already exists on profile_users");
}
if (!hasColumn("profile_users", "trust_level")) {
	db.exec(
		"ALTER TABLE profile_users ADD COLUMN trust_level INTEGER NOT NULL DEFAULT 0 CHECK (trust_level BETWEEN 0 AND 3)",
	);
	console.log("[ok] trust_level column added to profile_users");
} else {
	console.log("[skip] trust_level column already exists on profile_users");
}
if (!hasColumn("profile_users", "is_moderator")) {
	db.exec(
		"ALTER TABLE profile_users ADD COLUMN is_moderator INTEGER NOT NULL DEFAULT 0 CHECK (is_moderator IN (0,1))",
	);
	console.log("[ok] is_moderator column added to profile_users");
} else {
	console.log("[skip] is_moderator column already exists on profile_users");
}

// --- 2. Extend businesses (kbo_number) ---
if (!hasColumn("businesses", "kbo_number")) {
	db.exec("ALTER TABLE businesses ADD COLUMN kbo_number TEXT");
	console.log("[ok] kbo_number column added to businesses");
} else {
	console.log("[skip] kbo_number column already exists on businesses");
}

// --- 3. Extend conversations (context JSON) ---
if (!hasColumn("conversations", "context")) {
	db.exec("ALTER TABLE conversations ADD COLUMN context TEXT");
	console.log("[ok] context column added to conversations");
} else {
	console.log("[skip] context column already exists on conversations");
}

// --- 4. forum_categories ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_categories (
		id                    INTEGER PRIMARY KEY AUTOINCREMENT,
		slug                  TEXT NOT NULL UNIQUE,
		name                  TEXT NOT NULL,
		description           TEXT,
		parent_id             INTEGER REFERENCES forum_categories(id) ON DELETE RESTRICT,
		pillar                TEXT NOT NULL CHECK (pillar IN ('community','vakgebied','crossborder','regio','help')),
		moderator_group_id    INTEGER REFERENCES profile_users(id) ON DELETE SET NULL,
		sort_order            INTEGER NOT NULL DEFAULT 0,
		is_btw_helpdesk       INTEGER NOT NULL DEFAULT 0 CHECK (is_btw_helpdesk IN (0,1)),
		is_anonymous_allowed  INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous_allowed IN (0,1)),
		country_scope         TEXT NOT NULL DEFAULT 'all' CHECK (country_scope IN ('all','nl','be')),
		min_trust_level       INTEGER NOT NULL DEFAULT 0 CHECK (min_trust_level BETWEEN 0 AND 3),
		thread_count          INTEGER NOT NULL DEFAULT 0,
		last_activity_at      INTEGER,
		created_at            INTEGER NOT NULL
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_categories_pillar ON forum_categories(pillar, sort_order)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_categories_last_activity ON forum_categories(last_activity_at DESC)",
);
console.log("[ok] forum_categories table");

// --- 5. forum_threads ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_threads (
		id                INTEGER PRIMARY KEY AUTOINCREMENT,
		category_id       INTEGER NOT NULL REFERENCES forum_categories(id) ON DELETE RESTRICT,
		author_id         INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE RESTRICT,
		slug              TEXT NOT NULL,
		title             TEXT NOT NULL CHECK (length(title) BETWEEN 6 AND 160),
		body              TEXT NOT NULL CHECK (length(body) BETWEEN 20 AND 20000),
		body_html         TEXT NOT NULL,
		status            TEXT NOT NULL DEFAULT 'published'
		                  CHECK (status IN ('draft','published','under_review','hidden','archived','locked')),
		is_anonymous      INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0,1)),
		is_pinned         INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0,1)),
		is_locked         INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0,1)),
		country           TEXT CHECK (country IS NULL OR country IN ('nl','be')),
		view_count        INTEGER NOT NULL DEFAULT 0,
		comment_count     INTEGER NOT NULL DEFAULT 0,
		reaction_count    INTEGER NOT NULL DEFAULT 0,
		report_count      INTEGER NOT NULL DEFAULT 0,
		last_activity_at  INTEGER NOT NULL,
		created_at        INTEGER NOT NULL,
		updated_at        INTEGER NOT NULL,
		deleted_at        INTEGER,
		UNIQUE (category_id, slug)
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_threads_category_activity ON forum_threads(category_id, last_activity_at DESC)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_forum_threads_author ON forum_threads(author_id)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_threads_status ON forum_threads(status, last_activity_at DESC)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_threads_country ON forum_threads(country, last_activity_at DESC)",
);
console.log("[ok] forum_threads table");

// --- 6. forum_comments ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_comments (
		id                INTEGER PRIMARY KEY AUTOINCREMENT,
		thread_id         INTEGER NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
		author_id         INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE RESTRICT,
		parent_comment_id INTEGER REFERENCES forum_comments(id) ON DELETE SET NULL,
		body              TEXT NOT NULL CHECK (length(body) BETWEEN 2 AND 10000),
		body_html         TEXT NOT NULL,
		status            TEXT NOT NULL DEFAULT 'published'
		                  CHECK (status IN ('published','edited','under_review','hidden','deleted')),
		is_anonymous      INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0,1)),
		reaction_count    INTEGER NOT NULL DEFAULT 0,
		report_count      INTEGER NOT NULL DEFAULT 0,
		created_at        INTEGER NOT NULL,
		edited_at         INTEGER,
		deleted_at        INTEGER
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_comments_thread_time ON forum_comments(thread_id, created_at ASC)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_forum_comments_author ON forum_comments(author_id)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_comments_parent ON forum_comments(parent_comment_id)",
);
console.log("[ok] forum_comments table");

// --- 7. forum_thread_reactions ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_thread_reactions (
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		thread_id  INTEGER NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
		user_id    INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
		emoji      TEXT NOT NULL CHECK (emoji IN ('interesse','samenwerken','vraag','tip','lokaal','bedankt')),
		created_at INTEGER NOT NULL,
		UNIQUE (thread_id, user_id, emoji)
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_thread_reactions_thread ON forum_thread_reactions(thread_id)",
);
console.log("[ok] forum_thread_reactions table");

// --- 8. forum_comment_reactions ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_comment_reactions (
		id         INTEGER PRIMARY KEY AUTOINCREMENT,
		comment_id INTEGER NOT NULL REFERENCES forum_comments(id) ON DELETE CASCADE,
		user_id    INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
		emoji      TEXT NOT NULL CHECK (emoji IN ('interesse','samenwerken','vraag','tip','lokaal','bedankt')),
		created_at INTEGER NOT NULL,
		UNIQUE (comment_id, user_id, emoji)
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_comment_reactions_comment ON forum_comment_reactions(comment_id)",
);
console.log("[ok] forum_comment_reactions table");

// --- 9. forum_subscriptions ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_subscriptions (
		id                  INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id             INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
		target_type         TEXT NOT NULL CHECK (target_type IN ('category','thread')),
		target_id           INTEGER NOT NULL,
		notification_level  TEXT NOT NULL DEFAULT 'mentions'
		                    CHECK (notification_level IN ('all','mentions','none')),
		digest_frequency    TEXT NOT NULL DEFAULT 'weekly'
		                    CHECK (digest_frequency IN ('immediate','daily','weekly','never')),
		muted_until         INTEGER,
		created_at          INTEGER NOT NULL,
		UNIQUE (user_id, target_type, target_id)
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_subs_user ON forum_subscriptions(user_id, target_type)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_subs_target ON forum_subscriptions(target_type, target_id, notification_level)",
);
console.log("[ok] forum_subscriptions table");

// --- 10. forum_mentions ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_mentions (
		id                  INTEGER PRIMARY KEY AUTOINCREMENT,
		source_type         TEXT NOT NULL CHECK (source_type IN ('thread','comment')),
		source_id           INTEGER NOT NULL,
		mentioned_user_id   INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
		created_at          INTEGER NOT NULL,
		notified_at         INTEGER,
		UNIQUE (source_type, source_id, mentioned_user_id)
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_forum_mentions_user ON forum_mentions(mentioned_user_id, notified_at)",
);
console.log("[ok] forum_mentions table");

// --- 11. forum_unread_summary (per-user aggregate teller, PRD §7.3) ---
db.exec(`
	CREATE TABLE IF NOT EXISTS forum_unread_summary (
		user_id       INTEGER PRIMARY KEY REFERENCES profile_users(id) ON DELETE CASCADE,
		unread_count  INTEGER NOT NULL DEFAULT 0,
		mention_count INTEGER NOT NULL DEFAULT 0,
		updated_at    INTEGER NOT NULL
	)
`);
console.log("[ok] forum_unread_summary table");

// --- 12. classifieds_listings ---
db.exec(`
	CREATE TABLE IF NOT EXISTS classifieds_listings (
		id                  INTEGER PRIMARY KEY AUTOINCREMENT,
		slug                TEXT NOT NULL UNIQUE,
		author_id           INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE RESTRICT,
		type                TEXT NOT NULL CHECK (type IN ('aanbod','vraag','samenwerking','overstock','overflow_werk')),
		category_id         INTEGER REFERENCES categories(id) ON DELETE SET NULL,
		title               TEXT NOT NULL CHECK (length(title) BETWEEN 6 AND 120),
		description         TEXT NOT NULL,
		description_html    TEXT NOT NULL,
		price_cents         INTEGER,
		price_vat_included  INTEGER NOT NULL DEFAULT 0 CHECK (price_vat_included IN (0,1)),
		currency            TEXT NOT NULL DEFAULT 'EUR' CHECK (currency='EUR'),
		valid_until         INTEGER NOT NULL,
		gemeente_slug       TEXT REFERENCES gemeenten(slug) ON DELETE SET NULL,
		country             TEXT NOT NULL CHECK (country IN ('nl','be')),
		status              TEXT NOT NULL DEFAULT 'published'
		                    CHECK (status IN ('draft','published','under_review','hidden','expired','closed')),
		contact_preferences TEXT NOT NULL DEFAULT '{"messaging":true,"telegram":false,"email":false,"phone":false}',
		view_count          INTEGER NOT NULL DEFAULT 0,
		contact_count       INTEGER NOT NULL DEFAULT 0,
		report_count        INTEGER NOT NULL DEFAULT 0,
		created_at          INTEGER NOT NULL,
		updated_at          INTEGER NOT NULL,
		closed_at           INTEGER,
		deleted_at          INTEGER,
		expiry_notification_sent INTEGER NOT NULL DEFAULT 0
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_classifieds_active ON classifieds_listings(status, valid_until, created_at DESC)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_classifieds_type_country ON classifieds_listings(type, country, status, valid_until)",
);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_classifieds_category ON classifieds_listings(category_id, status)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_classifieds_author ON classifieds_listings(author_id)");
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_classifieds_gemeente ON classifieds_listings(gemeente_slug, status)",
);

// Sprint 3 — expiry_notification_sent. Idempotency-flag voor expire-classifieds
// cron. Nullable op oudere DBs; ALTER TABLE met NOT NULL + DEFAULT 0 vereist
// een rebuild, dus we gebruiken een reguliere NULL kolom en interpreteren
// NULL als "nog nooit gewaarschuwd". Idempotent via hasColumn-guard.
if (!hasColumn("classifieds_listings", "expiry_notification_sent")) {
	db.exec(
		"ALTER TABLE classifieds_listings ADD COLUMN expiry_notification_sent INTEGER NOT NULL DEFAULT 0",
	);
	console.log("[ok] classifieds_listings.expiry_notification_sent column added");
}

console.log("[ok] classifieds_listings table");

// --- 13. classifieds_images ---
db.exec(`
	CREATE TABLE IF NOT EXISTS classifieds_images (
		id          INTEGER PRIMARY KEY AUTOINCREMENT,
		listing_id  INTEGER NOT NULL REFERENCES classifieds_listings(id) ON DELETE CASCADE,
		path        TEXT NOT NULL,
		sort_order  INTEGER NOT NULL DEFAULT 0,
		created_at  INTEGER NOT NULL
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_classifieds_images_listing ON classifieds_images(listing_id, sort_order)",
);
console.log("[ok] classifieds_images table");

// --- 14. content_reports (polymorf target) ---
db.exec(`
	CREATE TABLE IF NOT EXISTS content_reports (
		id                INTEGER PRIMARY KEY AUTOINCREMENT,
		reporter_id       INTEGER REFERENCES profile_users(id) ON DELETE SET NULL,
		target_type       TEXT NOT NULL CHECK (target_type IN ('thread','comment','listing','user_profile')),
		target_id         INTEGER NOT NULL,
		reason            TEXT NOT NULL CHECK (reason IN
		                  ('spam','off_topic','scam','harassment','personal_attack','nsfw','illegal','misleading','other')),
		details           TEXT,
		status            TEXT NOT NULL DEFAULT 'open'
		                  CHECK (status IN ('open','under_review','resolved_ok','resolved_hidden','dismissed')),
		resolved_by       INTEGER REFERENCES profile_users(id) ON DELETE SET NULL,
		resolved_at       INTEGER,
		resolution_notes  TEXT,
		created_at        INTEGER NOT NULL,
		UNIQUE (reporter_id, target_type, target_id)
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_reports_status_created ON content_reports(status, created_at)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_reports_target ON content_reports(target_type, target_id)");
console.log("[ok] content_reports table");

// --- 15. moderation_log ---
db.exec(`
	CREATE TABLE IF NOT EXISTS moderation_log (
		id                 INTEGER PRIMARY KEY AUTOINCREMENT,
		actor_id           INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE RESTRICT,
		actor_role         TEXT NOT NULL CHECK (actor_role IN ('admin','moderator','system')),
		target_type        TEXT NOT NULL CHECK (target_type IN ('thread','comment','listing','user_profile','category')),
		target_id          INTEGER NOT NULL,
		action             TEXT NOT NULL CHECK (action IN
		                   ('hide','unhide','lock','unlock','archive','unarchive','pin','unpin',
		                    'move_category','warn_user','suspend_user','unsuspend_user',
		                    'close_listing','reopen_listing','delete','restore',
		                    'resolve_report','dismiss_report')),
		reason_code        TEXT NOT NULL,
		reason_public_text TEXT NOT NULL,
		related_report_id  INTEGER REFERENCES content_reports(id) ON DELETE SET NULL,
		created_at         INTEGER NOT NULL
	)
`);
db.exec(
	"CREATE INDEX IF NOT EXISTS idx_modlog_target ON moderation_log(target_type, target_id, created_at DESC)",
);
db.exec("CREATE INDEX IF NOT EXISTS idx_modlog_actor ON moderation_log(actor_id, created_at DESC)");
db.exec("CREATE INDEX IF NOT EXISTS idx_modlog_created ON moderation_log(created_at DESC)");
console.log("[ok] moderation_log table");

// --- 16. user_trust_levels ---
db.exec(`
	CREATE TABLE IF NOT EXISTS user_trust_levels (
		user_id            INTEGER PRIMARY KEY REFERENCES profile_users(id) ON DELETE CASCADE,
		level              INTEGER NOT NULL DEFAULT 0 CHECK (level BETWEEN 0 AND 3),
		profile_score      INTEGER NOT NULL DEFAULT 0,
		activity_score     INTEGER NOT NULL DEFAULT 0,
		report_score       INTEGER NOT NULL DEFAULT 0,
		computed_at        INTEGER NOT NULL,
		reasons            TEXT NOT NULL DEFAULT '[]'
	)
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_trust_user ON user_trust_levels(user_id)");
console.log("[ok] user_trust_levels table");

// --- 17. notification_preferences ---
db.exec(`
	CREATE TABLE IF NOT EXISTS notification_preferences (
		id                  INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id             INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
		channel             TEXT NOT NULL CHECK (channel IN ('email','telegram','in_app')),
		event_type          TEXT NOT NULL CHECK (event_type IN
		                    ('new_thread','new_comment','reply_to_thread','reply_to_comment',
		                     'mention','reaction','report_filed','report_resolved','listing_contact',
		                     'listing_expiring','digest_daily','digest_weekly','system_announcement')),
		enabled             INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
		updated_at          INTEGER NOT NULL,
		UNIQUE (user_id, channel, event_type)
	)
`);
db.exec("CREATE INDEX IF NOT EXISTS idx_notifpref_user ON notification_preferences(user_id)");
console.log("[ok] notification_preferences table");

// --- 18. user_onboarding_state ---
db.exec(`
	CREATE TABLE IF NOT EXISTS user_onboarding_state (
		user_id            INTEGER PRIMARY KEY REFERENCES profile_users(id) ON DELETE CASCADE,
		step               TEXT NOT NULL DEFAULT 'ken_ons'
		                   CHECK (step IN ('ken_ons','profiel_aanvullen','subscribe','eerste_post','klaar')),
		lifecycle          TEXT NOT NULL DEFAULT 'active'
		                   CHECK (lifecycle IN ('active','skipped','completed')),
		steps_completed    TEXT NOT NULL DEFAULT '[]',
		started_at         INTEGER NOT NULL,
		completed_at       INTEGER,
		skipped_at         INTEGER,
		last_seen_at       INTEGER NOT NULL
	)
`);
console.log("[ok] user_onboarding_state table");

// --- 19. admin_settings (runtime feature-flag key/value store) ---
db.exec(`
	CREATE TABLE IF NOT EXISTS admin_settings (
		key         TEXT PRIMARY KEY,
		value       TEXT NOT NULL,
		description TEXT,
		updated_at  INTEGER NOT NULL
	)
`);
console.log("[ok] admin_settings table");

// --- 20. FTS5 virtual tables (contentless + contentless_delete=1) ---
// SQLite 3.43+ supports `contentless_delete=1` waarmee DELETE ... WHERE rowid=?
// gewoon werkt op contentless FTS5-tabellen. Ouder SQLite vereist de
// INSERT('delete', rowid)-truc — onze productie draait 3.49, dus veilig.
db.exec(`
	CREATE VIRTUAL TABLE IF NOT EXISTS forum_threads_fts USING fts5(
		title, body, author_name,
		content='', contentless_delete=1
	)
`);
console.log("[ok] forum_threads_fts virtual table");

db.exec(`
	CREATE VIRTUAL TABLE IF NOT EXISTS forum_comments_fts USING fts5(
		body, author_name, thread_title,
		content='', contentless_delete=1
	)
`);
console.log("[ok] forum_comments_fts virtual table");

db.exec(`
	CREATE VIRTUAL TABLE IF NOT EXISTS classifieds_listings_fts USING fts5(
		title, description, gemeente, category_name, author_name,
		content='', contentless_delete=1
	)
`);
console.log("[ok] classifieds_listings_fts virtual table");

// --- 21. FTS5 sync triggers (keep FTS tables in sync with source rows) ---
// Let op: contentless-FTS5 vereist rowid-match in DELETE. Het trigger-patroon
// gebruikt daarom OLD.id als rowid en NEW.id na UPDATE/INSERT.

// classifieds_listings_fts triggers — INSERT/UPDATE indexeert alleen
// published (SERDE-less: triggers checken status in het trigger-body).
db.exec(`
	CREATE TRIGGER IF NOT EXISTS classifieds_listings_ai
	AFTER INSERT ON classifieds_listings
	WHEN NEW.status = 'published' AND NEW.deleted_at IS NULL
	BEGIN
		INSERT INTO classifieds_listings_fts(rowid, title, description, gemeente, category_name, author_name)
		VALUES (NEW.id, NEW.title, NEW.description, COALESCE(NEW.gemeente_slug, ''), '', '');
	END
`);
db.exec(`
	CREATE TRIGGER IF NOT EXISTS classifieds_listings_ad
	AFTER DELETE ON classifieds_listings
	BEGIN
		DELETE FROM classifieds_listings_fts WHERE rowid = OLD.id;
	END
`);
db.exec(`
	CREATE TRIGGER IF NOT EXISTS classifieds_listings_au
	AFTER UPDATE ON classifieds_listings
	BEGIN
		DELETE FROM classifieds_listings_fts WHERE rowid = OLD.id;
		INSERT INTO classifieds_listings_fts(rowid, title, description, gemeente, category_name, author_name)
		SELECT NEW.id, NEW.title, NEW.description, COALESCE(NEW.gemeente_slug, ''), '', ''
		WHERE NEW.status = 'published' AND NEW.deleted_at IS NULL;
	END
`);
console.log("[ok] classifieds_listings_fts triggers");

// forum_threads_fts — zelfde patroon
db.exec(`
	CREATE TRIGGER IF NOT EXISTS forum_threads_ai
	AFTER INSERT ON forum_threads
	WHEN NEW.status = 'published' AND NEW.deleted_at IS NULL
	BEGIN
		INSERT INTO forum_threads_fts(rowid, title, body, author_name)
		VALUES (NEW.id, NEW.title, NEW.body, '');
	END
`);
db.exec(`
	CREATE TRIGGER IF NOT EXISTS forum_threads_ad
	AFTER DELETE ON forum_threads
	BEGIN
		DELETE FROM forum_threads_fts WHERE rowid = OLD.id;
	END
`);
db.exec(`
	CREATE TRIGGER IF NOT EXISTS forum_threads_au
	AFTER UPDATE ON forum_threads
	BEGIN
		DELETE FROM forum_threads_fts WHERE rowid = OLD.id;
		INSERT INTO forum_threads_fts(rowid, title, body, author_name)
		SELECT NEW.id, NEW.title, NEW.body, ''
		WHERE NEW.status = 'published' AND NEW.deleted_at IS NULL;
	END
`);
console.log("[ok] forum_threads_fts triggers");

// forum_comments_fts — zelfde patroon
db.exec(`
	CREATE TRIGGER IF NOT EXISTS forum_comments_ai
	AFTER INSERT ON forum_comments
	WHEN NEW.status IN ('published','edited') AND NEW.deleted_at IS NULL
	BEGIN
		INSERT INTO forum_comments_fts(rowid, body, author_name, thread_title)
		VALUES (NEW.id, NEW.body, '', '');
	END
`);
db.exec(`
	CREATE TRIGGER IF NOT EXISTS forum_comments_ad
	AFTER DELETE ON forum_comments
	BEGIN
		DELETE FROM forum_comments_fts WHERE rowid = OLD.id;
	END
`);
db.exec(`
	CREATE TRIGGER IF NOT EXISTS forum_comments_au
	AFTER UPDATE ON forum_comments
	BEGIN
		DELETE FROM forum_comments_fts WHERE rowid = OLD.id;
		INSERT INTO forum_comments_fts(rowid, body, author_name, thread_title)
		SELECT NEW.id, NEW.body, '', ''
		WHERE NEW.status IN ('published','edited') AND NEW.deleted_at IS NULL;
	END
`);
console.log("[ok] forum_comments_fts triggers");

// --- Activatie / verenigingen-vliegwiel (PRD activatie §6) ---

// Ledengraaf: bedrijf ↔ vereniging. OidK is geen ledenadministratie; dit is een
// publieke zichtbaarheids-badge. status: self_declared|confirmed|rejected.
db.exec(`
  CREATE TABLE IF NOT EXISTS business_associations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    association_id INTEGER NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'self_declared',
    source TEXT NOT NULL DEFAULT 'member_self',
    created_at INTEGER NOT NULL,
    confirmed_at INTEGER,
    confirmed_by INTEGER REFERENCES profile_users(id),
    deleted_at INTEGER
  )
`);
// Eén actieve koppeling per (business, association); soft-deleted rijen tellen niet mee.
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_business_associations_active
  ON business_associations(business_id, association_id)
  WHERE deleted_at IS NULL
`);
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_business_associations_assoc
  ON business_associations(association_id) WHERE deleted_at IS NULL
`);
console.log("[ok] business_associations table");

// Regio-koppeling voor wervingsblok op /regio/[gemeente]. Many-to-many omdat
// koepels/regionale clubs vele gemeenten dekken, lokale verenigingen één.
db.exec(`
  CREATE TABLE IF NOT EXISTS association_gemeenten (
    association_id INTEGER NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
    gemeente_slug TEXT NOT NULL REFERENCES gemeenten(slug) ON DELETE CASCADE,
    is_primary INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (association_id, gemeente_slug)
  )
`);
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_association_gemeenten_slug
  ON association_gemeenten(gemeente_slug)
`);
console.log("[ok] association_gemeenten table");

// --- Foreign key constraints ---
// NOTE: FK constraints are defined in Drizzle schema files (.references()) and in CREATE TABLE
// statements above. For existing databases, CREATE TABLE IF NOT EXISTS won't alter tables to add
// new FK constraints. The Drizzle schema serves as documentation and type safety.
// Foreign key enforcement is enabled via `pragma foreign_keys = ON` in db/index.ts.
// For a full FK migration on an existing production DB, a table recreation would be needed.
// New fresh installs get FK constraints automatically via CREATE TABLE statements above.

// Summary
const tables = db
	.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
	.all() as Array<{ name: string }>;
console.log(`\nTotal tables in database: ${tables.length}`);
console.log(tables.map((t) => `  - ${t.name}`).join("\n"));

db.close();
console.log("\nAll tables setup compleet.");
