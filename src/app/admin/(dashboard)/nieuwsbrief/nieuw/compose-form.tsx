"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createCampaign, sendCampaign, sendTestEmail } from "../actions";

export function ComposeForm({ subscriberCount }: { subscriberCount: number }) {
	const router = useRouter();
	const [subject, setSubject] = useState("");
	const [bodyHtml, setBodyHtml] = useState("");
	const [saving, setSaving] = useState(false);
	const [sending, setSending] = useState(false);
	const [testSending, setTestSending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState<string | null>(null);
	const [campaignId, setCampaignId] = useState<number | null>(null);
	const [showConfirm, setShowConfirm] = useState(false);

	async function handleSaveDraft() {
		if (!subject.trim() || !bodyHtml.trim()) {
			setError("Onderwerp en inhoud zijn verplicht");
			return;
		}
		setSaving(true);
		setError(null);
		const formData = new FormData();
		formData.set("subject", subject);
		formData.set("bodyHtml", bodyHtml);
		const result = await createCampaign(formData);
		setSaving(false);
		if ("error" in result) {
			setError(result.error);
		} else {
			setCampaignId(result.id);
			setSuccess("Concept opgeslagen");
		}
	}

	async function handleTestEmail() {
		if (!campaignId) {
			setError("Sla eerst het concept op");
			return;
		}
		setTestSending(true);
		setError(null);
		const result = await sendTestEmail(campaignId);
		setTestSending(false);
		if (result.error) {
			setError(result.error);
		} else {
			setSuccess("Test e-mail verstuurd");
		}
	}

	async function handleSend() {
		if (!campaignId) return;
		setSending(true);
		setError(null);
		setShowConfirm(false);
		const result = await sendCampaign(campaignId);
		setSending(false);
		if ("error" in result) {
			setError(result.error);
		} else {
			setSuccess(`Nieuwsbrief verstuurd naar ${result.totalSent} abonnees`);
			router.push(`/admin/nieuwsbrief/${campaignId}`);
		}
	}

	return (
		<div className="space-y-6">
			{error && (
				<div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
					{error}
				</div>
			)}
			{success && (
				<div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
					{success}
				</div>
			)}

			<div className="rounded-lg border border-gray-200 bg-white p-6 space-y-4">
				<div>
					<label htmlFor="subject" className="block text-sm font-medium text-gray-700 mb-1">
						Onderwerp
					</label>
					<input
						id="subject"
						type="text"
						value={subject}
						onChange={(e) => setSubject(e.target.value)}
						className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-gray-500 focus:outline-none"
						placeholder="Onderwerp van de nieuwsbrief"
					/>
				</div>

				<div>
					<label htmlFor="bodyHtml" className="block text-sm font-medium text-gray-700 mb-1">
						Inhoud (HTML)
					</label>
					<textarea
						id="bodyHtml"
						value={bodyHtml}
						onChange={(e) => setBodyHtml(e.target.value)}
						rows={12}
						className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-mono focus:border-gray-500 focus:outline-none"
						placeholder="<h2>Titel</h2><p>Je nieuwsbrief inhoud...</p>"
					/>
					<p className="mt-1 text-xs text-gray-400">
						HTML wordt automatisch gewrapped in de e-mail template met header en footer.
					</p>
				</div>

				{bodyHtml && (
					<div>
						<p className="text-sm font-medium text-gray-700 mb-2">Voorbeeld</p>
						<div
							className="rounded-lg border border-gray-200 p-4 text-sm prose prose-sm max-w-none"
							dangerouslySetInnerHTML={{ __html: bodyHtml }}
						/>
					</div>
				)}
			</div>

			<div className="flex items-center gap-3">
				<button
					type="button"
					onClick={handleSaveDraft}
					disabled={saving}
					className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
				>
					{saving ? "Opslaan..." : campaignId ? "Concept bijwerken" : "Opslaan als concept"}
				</button>

				{campaignId && (
					<button
						type="button"
						onClick={handleTestEmail}
						disabled={testSending}
						className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
					>
						{testSending ? "Versturen..." : "Verstuur voorbeeld"}
					</button>
				)}

				{campaignId && (
					<>
						<button
							type="button"
							onClick={() => setShowConfirm(true)}
							disabled={sending}
							className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
						>
							{sending ? "Wordt verstuurd..." : `Verstuur naar ${subscriberCount} abonnees`}
						</button>

						{showConfirm && (
							<div className="flex items-center gap-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm">
								<span className="text-yellow-800">
									Weet je het zeker? Dit verstuurt naar {subscriberCount} abonnees.
								</span>
								<button
									type="button"
									onClick={handleSend}
									className="rounded bg-yellow-600 px-3 py-1 text-xs font-medium text-white hover:bg-yellow-700"
								>
									Ja, verstuur
								</button>
								<button
									type="button"
									onClick={() => setShowConfirm(false)}
									className="text-xs text-yellow-700 hover:underline"
								>
									Annuleer
								</button>
							</div>
						)}
					</>
				)}
			</div>
		</div>
	);
}
