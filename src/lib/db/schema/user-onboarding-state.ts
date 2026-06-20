import type { OnboardingLifecycle, OnboardingStep } from "@/lib/community/types";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Onboarding-wizard state per user. 5 stappen (ken_ons → profiel_aanvullen →
 * subscribe → eerste_post → klaar), `stepsCompleted` bewaart welke al
 * afgevinkt zijn (kan non-sequentieel vooruit lopen).
 *
 * `skipped_at` + banner "hervat onboarding" blijft zichtbaar tot user actief
 * dismisset (PRD brief-05 §1.13).
 *
 * Singleton per user (userId = PK).
 */
export const userOnboardingState = sqliteTable("user_onboarding_state", {
	userId: integer("user_id")
		.primaryKey()
		.references(() => profileUsers.id, { onDelete: "cascade" }),
	step: text("step").notNull().default("ken_ons").$type<OnboardingStep>(),
	lifecycle: text("lifecycle").notNull().default("active").$type<OnboardingLifecycle>(),
	stepsCompleted: text("steps_completed", { mode: "json" })
		.$type<OnboardingStep[]>()
		.notNull()
		.default([]),
	startedAt: integer("started_at").notNull(),
	completedAt: integer("completed_at"),
	skippedAt: integer("skipped_at"),
	lastSeenAt: integer("last_seen_at").notNull(),
});
