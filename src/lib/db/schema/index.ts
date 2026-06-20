export { businesses } from "./businesses";
export { categories } from "./categories";
export { tags } from "./tags";
export { businessCategories, businessTags } from "./relations";
export { articles } from "./articles";
export { subscribers } from "./subscribers";
export { adminUsers } from "./admin";
export { associations } from "./associations";
export { gemeenten } from "./gemeenten-db";
// Activatie / verenigingen-vliegwiel — ledengraaf + regio-koppeling.
// Zie .claude/briefs/prd-activatie-00-main.md §6.
export { businessAssociations } from "./business-associations";
export { associationGemeenten } from "./association-gemeenten";
export { profileUsers } from "./profile-users";
export { claims } from "./claims";
export { claimReconfirmationDrafts } from "./claim-reconfirmation";
export { messages, messageTemplates } from "./messages";
export { profileEditHistory } from "./profile-edit-history";
export { entityNews } from "./entity-news";
export { events } from "./events";
export { newsletterCampaigns, newsletterSends } from "./newsletter";
export { feedSources } from "./feed-sources";
export { feedItems } from "./feed-items";
export { conversations, conversationMessages } from "./communications";
export { businessReports, feedback } from "./reports";
export { telegramLinks, telegramLinkTokens, telegramReplyContexts } from "./telegram";
export { pressContacts, pressReleases, pressSends } from "./press";
export {
	outreachDrafts,
	outreachBacklinks,
	outreachCitations,
	outreachGastposts,
} from "./outreach";
export { roadmapItems } from "./roadmap-items";
export { roadmapVotes } from "./roadmap-votes";
export { surveys } from "./surveys";
export { surveyQuestions } from "./survey-questions";
export { surveyResponses } from "./survey-responses";
export { surveyAnswers } from "./survey-answers";
export { characterDismissals } from "./character-dismissals";

// Community v1 — forum + V&A + moderation + notifications + onboarding.
// Zie .claude/briefs/prd-forum-05-tech-arch.md §1.
export { forumCategories } from "./forum-categories";
export { forumThreads } from "./forum-threads";
export { forumComments } from "./forum-comments";
export { forumThreadReactions, forumCommentReactions } from "./forum-reactions";
export { forumSubscriptions } from "./forum-subscriptions";
export { forumMentions } from "./forum-mentions";
export { forumUnreadSummary } from "./forum-unread-summary";
export { classifiedsListings } from "./classifieds-listings";
export { classifiedsImages } from "./classifieds-images";
export { contentReports } from "./content-reports";
export { moderationLog } from "./moderation-log";
export { userTrustLevels } from "./user-trust-levels";
export { notificationPreferences } from "./notification-preferences";
export { userOnboardingState } from "./user-onboarding-state";
export { adminSettings } from "./admin-settings";

// Search-engine analytics (Google Search Console + future Bing). Zie src/lib/gsc-client.ts.
export { gscQueriesDaily, gscPagesDaily, gscTotalsDaily, gscIngestState } from "./gsc-stats";
