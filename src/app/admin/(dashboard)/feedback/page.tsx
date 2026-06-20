import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import { FeedbackTable } from "./feedback-client";

export const metadata: Metadata = {
	title: "Feedback — Admin",
};

type FeedbackRow = {
	id: number;
	type: string;
	description: string;
	reporter_email: string | null;
	page_url: string | null;
	user_agent: string | null;
	reporter_ip: string;
	status: string;
	admin_notes: string | null;
	telegram_msg_id: number | null;
	created_at: number;
};

export default function FeedbackPage() {
	const items = sqlite
		.prepare("SELECT * FROM feedback ORDER BY created_at DESC")
		.all() as FeedbackRow[];

	const openCount = items.filter((i) => i.status === "open").length;

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Feedback</h1>
				<div className="flex items-center gap-3">
					{openCount > 0 && (
						<span className="rounded-full bg-yellow-100 px-2.5 py-0.5 text-xs font-medium text-yellow-700">
							{openCount} open
						</span>
					)}
					<span className="text-sm text-gray-500">{items.length} totaal</span>
				</div>
			</div>

			<FeedbackTable items={items} />
		</div>
	);
}
