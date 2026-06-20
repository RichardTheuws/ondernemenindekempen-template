/**
 * Survey shapes consumed by the UI wizard.
 *
 * The API agent must deliver GET /api/surveys/[slug] and
 * POST /api/surveys/[slug]/submit conforming to these types.
 */

export type QuestionType =
	| "single_choice"
	| "multi_choice"
	| "ranking"
	| "likert"
	| "open_text"
	| "email";

export interface SurveyOption {
	/** Stable key sent back in the answer payload. */
	key: string;
	label: string;
	/** Optional help text shown under the option. */
	help?: string;
}

export interface SurveyQuestion {
	/** Stable key referenced by answers. */
	key: string;
	type: QuestionType;
	title: string;
	/** Optional sub-text rendered under the title. */
	description?: string;
	required?: boolean;
	options?: SurveyOption[];
	/** For multi_choice and ranking, the max number of selections. */
	maxChoices?: number;
	/** For likert, the labels for 1..N (usually length 5). */
	likertLabels?: string[];
	/** For open_text, max chars (default 1000). */
	maxChars?: number;
	/** For email, whether to require a valid format. */
	emailValidated?: boolean;
}

export interface Survey {
	slug: string;
	title: string;
	introduction: string;
	questions: SurveyQuestion[];
}

/** Possible answer payloads per type. Indexed by question key. */
export type AnswerValue =
	| { type: "single_choice"; value: string }
	| { type: "multi_choice"; value: string[] }
	| { type: "ranking"; value: string[] /* ordered */ }
	| { type: "likert"; value: number }
	| { type: "open_text"; value: string }
	| { type: "email"; value: string }
	| { type: "skipped" };

export type SurveyAnswers = Record<string, AnswerValue>;

export interface SurveySubmitRequest {
	answers: SurveyAnswers;
	/** Opt-in email provided at the end, if any. Separate from question answers. */
	followupEmail?: string;
}

export interface SurveySubmitResponse {
	ok: true;
	/** Response id the server assigned — useful for debugging or thanks page. */
	responseId: number;
}
