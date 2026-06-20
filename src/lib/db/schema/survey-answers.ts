import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { surveyQuestions } from "./survey-questions";
import { surveyResponses } from "./survey-responses";

/**
 * One row per answered question per response. Which column is populated
 * depends on the question type:
 *   - open_text, email       -> answerText
 *   - single_choice, likert  -> answerValue (option index for single_choice, scale value for likert)
 *   - multi_choice, ranking  -> answerOptionsJson (array of chosen option indexes, ordered for ranking)
 *
 * Unanswered optional questions are NOT stored (no row).
 */
export const surveyAnswers = sqliteTable("survey_answers", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	responseId: integer("response_id")
		.notNull()
		.references(() => surveyResponses.id, { onDelete: "cascade" }),
	questionId: integer("question_id")
		.notNull()
		.references(() => surveyQuestions.id, { onDelete: "cascade" }),
	answerText: text("answer_text"),
	answerValue: integer("answer_value"),
	answerOptionsJson: text("answer_options_json"),
});
