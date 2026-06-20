"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { replyToFeedback } from "./actions";

type ReplyFormProps = {
	feedbackId: number;
	reporterEmail: string | null;
	feedbackType: string;
};

const TYPE_LABELS: Record<string, string> = {
	bug: "Bug",
	suggestie: "Suggestie",
	vraag: "Vraag",
};

export function ReplyForm({ feedbackId, reporterEmail, feedbackType }: ReplyFormProps) {
	const router = useRouter();
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [body, setBody] = useState("");
	const [imageUrls, setImageUrls] = useState<string[]>([]);
	const [uploading, setUploading] = useState(false);
	const [sending, setSending] = useState(false);
	const [success, setSuccess] = useState(false);
	const [error, setError] = useState<string | null>(null);

	if (!reporterEmail) {
		return (
			<div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
				<p className="text-xs text-amber-700">
					Geen e-mailadres opgegeven — beantwoorden is niet mogelijk. Gebruik de admin notities
					hierboven om intern commentaar achter te laten.
				</p>
			</div>
		);
	}

	if (success) {
		return (
			<div className="rounded-md border border-green-200 bg-green-50 px-3 py-2">
				<p className="text-sm font-medium text-green-700">Reactie verzonden naar {reporterEmail}</p>
			</div>
		);
	}

	async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
		const file = e.target.files?.[0];
		if (!file) return;

		if (imageUrls.length >= 4) {
			setError("Maximaal 4 afbeeldingen");
			return;
		}

		setUploading(true);
		setError(null);

		try {
			const formData = new FormData();
			formData.append("file", file);
			formData.append("context", "feedback");
			formData.append("feedbackId", String(feedbackId));
			formData.append("type", "image");

			const res = await fetch("/api/admin/upload", {
				method: "POST",
				body: formData,
			});

			const data = await res.json();

			if (!res.ok) {
				setError(data.error ?? "Upload mislukt");
			} else {
				setImageUrls((prev) => [...prev, data.url]);
			}
		} catch {
			setError("Upload mislukt");
		} finally {
			setUploading(false);
			// Reset file input so same file can be re-selected
			if (fileInputRef.current) fileInputRef.current.value = "";
		}
	}

	function handleRemoveImage(index: number) {
		setImageUrls((prev) => prev.filter((_, i) => i !== index));
	}

	async function handleSend() {
		if (!body.trim()) {
			setError("Typ een bericht");
			return;
		}

		setSending(true);
		setError(null);

		const result = await replyToFeedback(feedbackId, body, imageUrls);

		if (result.error) {
			setError(result.error);
			setSending(false);
		} else {
			setSuccess(true);
			router.refresh();
		}
	}

	const typeLabel = TYPE_LABELS[feedbackType]?.toLowerCase() ?? "feedback";

	return (
		<div className="rounded-md border border-blue-200 bg-blue-50/50">
			<div className="border-b border-blue-200 bg-blue-50 px-3 py-2">
				<h4 className="text-xs font-semibold text-blue-800">Beantwoorden</h4>
				<p className="text-xs text-blue-600">
					Reactie op {typeLabel} van {reporterEmail}
				</p>
			</div>

			<div className="space-y-3 p-3">
				<textarea
					value={body}
					onChange={(e) => setBody(e.target.value)}
					onClick={(e) => e.stopPropagation()}
					onKeyDown={(e) => e.stopPropagation()}
					rows={4}
					maxLength={5000}
					placeholder="Typ je reactie..."
					className="w-full resize-y rounded-md border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 placeholder:text-gray-400 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400"
				/>

				{/* Uploaded images */}
				{imageUrls.length > 0 && (
					<div className="flex flex-wrap gap-2">
						{imageUrls.map((url, index) => (
							<div key={url} className="group relative">
								<img
									src={url}
									alt={`Bijlage ${index + 1}`}
									className="h-16 w-16 rounded border border-gray-200 object-cover"
								/>
								<button
									type="button"
									onClick={(e) => {
										e.stopPropagation();
										handleRemoveImage(index);
									}}
									className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100"
									title="Verwijderen"
								>
									x
								</button>
							</div>
						))}
					</div>
				)}

				{/* Actions row */}
				<div className="flex items-center gap-2">
					<label
						className={`inline-flex cursor-pointer items-center gap-1 rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-600 transition-colors hover:bg-gray-50 ${uploading ? "opacity-50" : ""}`}
					>
						<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path
								fillRule="evenodd"
								d="M1 8a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 018.07 3h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0016.07 6H17a2 2 0 012 2v7a2 2 0 01-2 2H3a2 2 0 01-2-2V8zm13.5 3a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM10 14a3 3 0 100-6 3 3 0 000 6z"
								clipRule="evenodd"
							/>
						</svg>
						{uploading ? "Uploaden..." : "Afbeelding toevoegen"}
						<input
							ref={fileInputRef}
							type="file"
							accept="image/jpeg,image/png,image/webp,image/gif"
							className="hidden"
							onChange={handleUpload}
							disabled={uploading || imageUrls.length >= 4}
							onClick={(e) => e.stopPropagation()}
						/>
					</label>

					<button
						type="button"
						disabled={sending || !body.trim()}
						onClick={(e) => {
							e.stopPropagation();
							handleSend();
						}}
						className="inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
					>
						<svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.896 28.896 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
						</svg>
						{sending ? "Verzenden..." : "Reactie versturen"}
					</button>
				</div>

				{error && <p className="text-xs text-red-600">{error}</p>}
			</div>
		</div>
	);
}
