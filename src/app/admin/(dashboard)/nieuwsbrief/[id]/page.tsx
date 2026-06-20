import { sqlite } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CampaignActions } from "./campaign-actions";

type Campaign = {
	id: number;
	subject: string;
	body_html: string;
	status: string;
	total_recipients: number;
	sent_count: number;
	failed_count: number;
	started_at: number | null;
	completed_at: number | null;
	created_at: number;
};

type SendRow = {
	send_id: number;
	email: string;
	status: string;
	sent_at: number | null;
	error: string | null;
};

const statusLabels: Record<string, string> = {
	draft: "Concept",
	sending: "Wordt verstuurd",
	sent: "Verstuurd",
	failed: "Mislukt",
};

export default async function CampaignDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const campaignId = Number(id);

	const campaign = sqlite
		.prepare("SELECT * FROM newsletter_campaigns WHERE id = ?")
		.get(campaignId) as Campaign | undefined;

	if (!campaign) notFound();

	const sends = sqlite
		.prepare(
			`SELECT ns.id as send_id, s.email, ns.status, ns.sent_at, ns.error
			 FROM newsletter_sends ns
			 JOIN subscribers s ON s.id = ns.subscriber_id
			 WHERE ns.campaign_id = ?
			 ORDER BY ns.sent_at DESC NULLS LAST`,
		)
		.all(campaignId) as SendRow[];

	const pendingCount = sends.filter((s) => s.status === "pending").length;

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div>
					<Link href="/admin/nieuwsbrief" className="text-sm text-gray-500 hover:text-gray-700">
						Nieuwsbrief
					</Link>
					<h1 className="text-2xl font-bold text-gray-900">{campaign.subject}</h1>
					<p className="mt-1 text-sm text-gray-500">
						{statusLabels[campaign.status] ?? campaign.status}
						{campaign.completed_at &&
							` — ${new Date(campaign.completed_at * 1000).toLocaleString("nl-NL")}`}
					</p>
				</div>
				<CampaignActions campaignId={campaign.id} status={campaign.status} />
			</div>

			{/* Stats */}
			<div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<p className="text-sm text-gray-500">Totaal</p>
					<p className="text-2xl font-bold text-gray-900">{campaign.total_recipients}</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<p className="text-sm text-gray-500">Verstuurd</p>
					<p className="text-2xl font-bold text-green-600">{campaign.sent_count}</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<p className="text-sm text-gray-500">Mislukt</p>
					<p className="text-2xl font-bold text-red-600">{campaign.failed_count}</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<p className="text-sm text-gray-500">Wachtend</p>
					<p className="text-2xl font-bold text-gray-500">{pendingCount}</p>
				</div>
			</div>

			{/* Preview */}
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="mb-3 text-sm font-medium text-gray-700">Voorbeeld</h2>
				<div
					className="prose prose-sm max-w-none"
					dangerouslySetInnerHTML={{ __html: campaign.body_html }}
				/>
			</div>

			{/* Recipients */}
			{sends.length > 0 && (
				<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
					<table className="min-w-full divide-y divide-gray-200">
						<thead className="bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									E-mail
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Status
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Verstuurd
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Fout
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{sends.map((s) => (
								<tr key={s.send_id}>
									<td className="px-4 py-3 text-sm text-gray-900">{s.email}</td>
									<td className="px-4 py-3 text-sm">
										<span
											className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
												s.status === "sent"
													? "bg-green-100 text-green-700"
													: s.status === "failed"
														? "bg-red-100 text-red-700"
														: "bg-gray-100 text-gray-700"
											}`}
										>
											{s.status}
										</span>
									</td>
									<td className="px-4 py-3 text-sm text-gray-500">
										{s.sent_at ? new Date(s.sent_at * 1000).toLocaleString("nl-NL") : "-"}
									</td>
									<td className="px-4 py-3 text-sm text-red-500">{s.error ?? "-"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
