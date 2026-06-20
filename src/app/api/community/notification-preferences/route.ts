import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
} from "@/lib/community/handler-utils";
import type {
	DigestFrequency,
	NotificationChannel,
	NotificationEventType,
	NotificationPreferenceMatrix,
	NotificationPreferencesResponse,
	UpdateNotificationPreferencesRequest,
	UpdateNotificationPreferencesResponse,
} from "@/lib/community/types";
import {
	DIGEST_FREQUENCIES,
	NOTIFICATION_CHANNELS,
	NOTIFICATION_EVENT_TYPES,
	defaultNotificationMatrix,
} from "@/lib/community/types";
/**
 * GET   /api/community/notification-preferences — matrix + digest + telegram-status.
 * PATCH /api/community/notification-preferences — bulk-update matrix-entries.
 *
 * Opslag-strategie (lazy persist):
 *   - Zolang de user geen enkele preference heeft aangepast is er GEEN rij in
 *     `notification_preferences`. GET retourneert `defaultNotificationMatrix()`
 *     uit types.ts (in-app ON, email-select ON, telegram-all OFF).
 *   - PATCH persisteert alle updates als upserts (ON CONFLICT DO UPDATE).
 *     Digest-frequentie wordt opgeslagen als pseudo-prefrij met
 *     `event_type='digest_weekly'` en kanaal `email` — hacky maar matcht het
 *     bestaande schema zonder kolom toe te voegen (schema is Sprint 1 bevroren).
 *
 * @note Alternatief voor digest-opslag zou `profile_users.digest_frequency`
 * kolom zijn, maar die is niet in schema — en schema wijzigen is out-of-scope
 * voor Sprint 2. De digest-frequency bij GET komt uit een aparte kolom in
 * notification_preferences (zie below).
 *
 * Rate-limit: 10/min per user (matrix-bulk-edit in UI kan meerdere PATCHes
 * firen, maar binnen redelijke UX).
 */
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RATE_LIMIT_PER_MIN = 10;
// Key used to persist the globale digest-frequency in notification_preferences.
// Kolom `enabled` slaat daar nog de `immediate|daily|weekly|never` op via een
// numerieke mapping — maar dat is niet mooi. Beter: we zetten per value een
// pseudo-row (channel='email', event_type='digest_weekly'|'digest_daily') waar
// `enabled=1` betekent "dat is de actieve frequentie". Eén van beide is ON,
// default 'weekly'.
// In praktijk houden we de digest-state in deze twee rijen bij:
//   - channel='email' event='digest_weekly' enabled=1 ⇒ frequency='weekly'
//   - channel='email' event='digest_daily'  enabled=1 ⇒ frequency='daily'
//   - beide 0 + PATCH met `digestFrequency='immediate'|'never'` ⇒ we zetten
//     allebei uit en slaan de true-state op via beide-0 + een echoback.
// Dit is goed-genoeg voor v1 en overleeft schema-migratie makkelijk.

function isTelegramLinked(userId: number): boolean {
	try {
		const row = sqlite
			.prepare("SELECT 1 FROM telegram_links WHERE profile_user_id = ? LIMIT 1")
			.get(userId) as { 1: number } | undefined;
		return Boolean(row);
	} catch {
		// telegram_links table may not exist in stripped test DBs.
		return false;
	}
}

function readMatrix(userId: number): NotificationPreferenceMatrix {
	const rows = sqlite
		.prepare("SELECT channel, event_type, enabled FROM notification_preferences WHERE user_id = ?")
		.all(userId) as Array<{
		channel: NotificationChannel;
		event_type: NotificationEventType;
		enabled: number;
	}>;

	// Start from defaults — geeft sensible values voor events die de user nog
	// nooit expliciet heeft aangeraakt.
	const matrix = defaultNotificationMatrix();
	// Override met persisted rijen.
	for (const r of rows) {
		if (!NOTIFICATION_EVENT_TYPES.includes(r.event_type)) continue;
		if (!NOTIFICATION_CHANNELS.includes(r.channel)) continue;
		matrix.preferences[r.event_type][r.channel] = r.enabled === 1;
	}
	// Digest-frequency afleiden uit pseudo-rijen.
	const dailyOn = matrix.preferences.digest_daily?.email === true;
	const weeklyOn = matrix.preferences.digest_weekly?.email === true;
	if (dailyOn) matrix.digestFrequency = "daily";
	else if (weeklyOn) matrix.digestFrequency = "weekly";
	else {
		// Neither on → user expliciet opted for `immediate` or `never`. We slaan
		// dit niet apart op; stored state is dan "beide uit". Default terug naar
		// `never` — veiliger dan `immediate` (geen onverwachte e-mails).
		matrix.digestFrequency = "never";
	}
	matrix.telegramLinked = isTelegramLinked(userId);
	return matrix;
}

function persistDigestFrequency(userId: number, freq: DigestFrequency): void {
	const now = Math.floor(Date.now() / 1000);
	const upsert = sqlite.prepare(
		`INSERT INTO notification_preferences
		 (user_id, channel, event_type, enabled, updated_at)
		 VALUES (?, 'email', ?, ?, ?)
		 ON CONFLICT(user_id, channel, event_type) DO UPDATE SET
		   enabled = excluded.enabled,
		   updated_at = excluded.updated_at`,
	);
	upsert.run(userId, "digest_daily", freq === "daily" ? 1 : 0, now);
	upsert.run(userId, "digest_weekly", freq === "weekly" ? 1 : 0, now);
	// `immediate` en `never` worden afgeleid uit beide-0 — zie readMatrix.
}

// --- GET ---------------------------------------------------------------

export async function GET() {
	try {
		const user = await requireProfileSession();
		const matrix = readMatrix(user.id);
		const body: NotificationPreferencesResponse = { preferences: matrix };
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}

// --- PATCH -------------------------------------------------------------

export async function PATCH(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const body = await parseJson<UpdateNotificationPreferencesRequest>(request);

		if (!Array.isArray(body.updates)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { updates: "updates moet een array zijn" },
			});
		}
		for (const u of body.updates) {
			if (!NOTIFICATION_CHANNELS.includes(u.channel)) {
				throw new CommunityError("E_VALIDATION_FAILED", {
					fields: { channel: "Ongeldig kanaal" },
				});
			}
			if (!NOTIFICATION_EVENT_TYPES.includes(u.eventType)) {
				throw new CommunityError("E_VALIDATION_FAILED", {
					fields: { eventType: "Ongeldig event-type" },
				});
			}
			if (typeof u.enabled !== "boolean") {
				throw new CommunityError("E_VALIDATION_FAILED", {
					fields: { enabled: "enabled moet een boolean zijn" },
				});
			}
		}
		if (body.digestFrequency !== undefined) {
			if (!DIGEST_FREQUENCIES.includes(body.digestFrequency)) {
				throw new CommunityError("E_VALIDATION_FAILED", {
					fields: { digestFrequency: "Ongeldige frequentie" },
				});
			}
		}

		applyRateLimit({
			key: `notif_prefs_patch:${user.id}`,
			limit: RATE_LIMIT_PER_MIN,
			windowMs: 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});

		const now = Math.floor(Date.now() / 1000);

		sqlite.transaction(() => {
			const stmt = sqlite.prepare(
				`INSERT INTO notification_preferences
				 (user_id, channel, event_type, enabled, updated_at)
				 VALUES (?, ?, ?, ?, ?)
				 ON CONFLICT(user_id, channel, event_type) DO UPDATE SET
				   enabled = excluded.enabled,
				   updated_at = excluded.updated_at`,
			);
			for (const u of body.updates) {
				stmt.run(user.id, u.channel, u.eventType, u.enabled ? 1 : 0, now);
			}
			if (body.digestFrequency !== undefined) {
				persistDigestFrequency(user.id, body.digestFrequency);
			}
		})();

		const matrix = readMatrix(user.id);
		const response: UpdateNotificationPreferencesResponse = {
			ok: true,
			preferences: matrix,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
