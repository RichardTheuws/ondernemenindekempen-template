import { pingIndexNow } from "./indexnow";

const SITE_URL = "https://www.ondernemenindekempen.nl";

type PublishContentType = "nieuws" | "kennisbank";

export interface NotifyPublishedInput {
	type: PublishContentType;
	slug: string;
	publishedAt?: Date | null;
}

/**
 * Notify search engines (currently IndexNow → Bing/Yandex) that a piece of
 * content was published. Fire-and-forget: errors are swallowed, return is
 * `void`. No-op if `INDEXNOW_KEY` is not set.
 *
 * Skips items with a future `publishedAt` — those should be re-pinged when
 * they actually go live (TODO: cron-based re-ping when scheduled posts
 * become available).
 *
 * Caller is responsible for only calling this when content has
 * `status='published'` (not draft, not pending review).
 */
export async function notifyPublished(input: NotifyPublishedInput): Promise<void> {
	if (input.publishedAt && input.publishedAt.getTime() > Date.now()) {
		return;
	}
	const url = `${SITE_URL}/${input.type}/${input.slug}`;
	await pingIndexNow([url]).catch(() => {
		// pingIndexNow already swallows errors; this catch is defense-in-depth.
	});
}
