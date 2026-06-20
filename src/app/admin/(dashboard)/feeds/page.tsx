import { db } from "@/lib/db";
import { feedItems, feedSources } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { FeedTable } from "./feed-table";

export const metadata: Metadata = {
	title: "Feeds | Admin",
};

export default function FeedsPage() {
	const sources = db.select().from(feedSources).all();

	const pendingCount = db
		.select({ count: sql<number>`count(*)` })
		.from(feedItems)
		.where(eq(feedItems.status, "pending"))
		.get();

	return (
		<div>
			<div className="flex items-center justify-between">
				<div>
					<h1 className="text-2xl font-bold text-gray-900">Feeds</h1>
					<p className="mt-1 text-sm text-gray-500">
						Beheer externe bronnen voor nieuws en evenementen.
					</p>
				</div>
				<div className="flex gap-3">
					{(pendingCount?.count ?? 0) > 0 && (
						<Link
							href="/admin/feeds/wachtrij"
							className="rounded-md bg-yellow-50 px-4 py-2 text-sm font-medium text-yellow-700 hover:bg-yellow-100"
						>
							{pendingCount?.count} wachtend
						</Link>
					)}
					<Link
						href="/admin/feeds/nieuw"
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Feed toevoegen
					</Link>
				</div>
			</div>

			{sources.length === 0 ? (
				<div className="mt-8 rounded-lg border border-gray-200 bg-white px-6 py-12 text-center">
					<p className="text-sm text-gray-500">Nog geen feed sources geconfigureerd.</p>
					<Link
						href="/admin/feeds/nieuw"
						className="mt-4 inline-block rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Eerste feed toevoegen
					</Link>
				</div>
			) : (
				<div className="mt-6">
					<FeedTable sources={sources} />
				</div>
			)}
		</div>
	);
}
