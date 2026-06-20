import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { surveys } from "./surveys";

/**
 * One row per completed survey submission.
 *
 * `respondentHash` is sha256(ip + ua + SURVEY_SALT) — same pattern as
 * page_views / roadmap_votes — and dedupes repeat submissions from the same
 * device (enforced at the INSERT layer, not via unique index, because a
 * `completed_at IS NULL` row is allowed to exist during multi-step flows).
 *
 * `segmentsJson` stores the FIRST TWO QUESTIONS' answers separately
 * (is_entrepreneur, is_in_region, is_on_site, is_claimed,
 * is_association_member) so admin dashboards can weight responses per segment
 * without joining back into answers.
 *
 * `respondentEmail` is plaintext, but ONLY stored when the respondent
 * explicitly opted in ("stuur mij de resultaten"). Otherwise null.
 */
export const surveyResponses = sqliteTable("survey_responses", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	surveyId: integer("survey_id")
		.notNull()
		.references(() => surveys.id, { onDelete: "cascade" }),
	respondentHash: text("respondent_hash").notNull(),
	respondentEmail: text("respondent_email"),
	userAgentSnippet: text("user_agent_snippet"),
	segmentsJson: text("segments_json"),
	startedAt: integer("started_at", { mode: "timestamp" }),
	completedAt: integer("completed_at", { mode: "timestamp" }),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
