import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { surveys } from "./surveys";

/**
 * Survey questions, ordered by `position` within a survey.
 *
 * `optionsJson` schema varies per `questionType`:
 *   - single_choice / multi_choice: `["optie A", "optie B", ...]`
 *   - ranking: `["item 1", "item 2", ...]` (respondent ranks them)
 *   - likert: `{min:1, max:5, minLabel:"oneens", maxLabel:"eens"}`
 *   - open_text / email: null (no options)
 *
 * The answers table stores chosen indexes (not labels) so options can be
 * relabelled without invalidating historical data.
 */
export const surveyQuestions = sqliteTable("survey_questions", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	surveyId: integer("survey_id")
		.notNull()
		.references(() => surveys.id, { onDelete: "cascade" }),
	position: integer("position").notNull(),
	questionType: text("question_type", {
		enum: ["single_choice", "multi_choice", "ranking", "likert", "open_text", "email"],
	}).notNull(),
	questionText: text("question_text").notNull(),
	required: integer("required", { mode: "boolean" }).notNull().default(false),
	optionsJson: text("options_json"),
	helpText: text("help_text"),
});
