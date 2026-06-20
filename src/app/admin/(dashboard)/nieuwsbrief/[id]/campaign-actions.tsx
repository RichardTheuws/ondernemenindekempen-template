"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteCampaign, sendCampaign, sendTestEmail } from "../actions";

export function CampaignActions({ campaignId, status }: { campaignId: number; status: string }) {
	const router = useRouter();
	const [loading, setLoading] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	async function handleAction(action: string) {
		setLoading(action);
		setError(null);
		if (action === "test") {
			const result = await sendTestEmail(campaignId);
			if (result.error) setError(result.error);
		} else if (action === "send") {
			const result = await sendCampaign(campaignId);
			if ("error" in result) {
				setError(result.error);
			} else {
				router.refresh();
			}
		} else if (action === "delete") {
			const result = await deleteCampaign(campaignId);
			if (result.error) {
				setError(result.error);
			} else {
				router.push("/admin/nieuwsbrief");
			}
		}
		setLoading(null);
	}

	return (
		<div className="flex items-center gap-2">
			{error && <span className="text-sm text-red-600">{error}</span>}

			{status === "draft" && (
				<>
					<button
						type="button"
						onClick={() => handleAction("test")}
						disabled={loading !== null}
						className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
					>
						{loading === "test" ? "Versturen..." : "Test e-mail"}
					</button>
					<button
						type="button"
						onClick={() => handleAction("send")}
						disabled={loading !== null}
						className="rounded-lg bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{loading === "send" ? "Wordt verstuurd..." : "Verstuur"}
					</button>
				</>
			)}

			<button
				type="button"
				onClick={() => handleAction("delete")}
				disabled={loading !== null}
				className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
			>
				{loading === "delete" ? "Verwijderen..." : "Verwijder"}
			</button>
		</div>
	);
}
