import { sqlite } from "@/lib/db";
import Link from "next/link";

export const dynamic = "force-dynamic";

interface DraftRow {
	id: number;
	claim_id: number;
	business_id: number;
	business_name: string;
	to_email: string;
	to_name: string | null;
	subject_rendered: string;
	body_rendered: string;
	confirmation_token: string;
	expires_at: number;
	status: string;
	sent_at: number | null;
	confirmed_at: number | null;
	withdrawn_at: number | null;
	created_at: number;
}

const STATUS_LABEL: Record<string, string> = {
	pending: "Klaar om te versturen",
	sent: "Verstuurd",
	confirmed: "Bevestigd door eigenaar",
	withdrawn: "Ingetrokken door eigenaar",
	expired: "Vervallen (30d voorbij)",
	bounced: "Bounce — mail mislukt",
};

const STATUS_COLOR: Record<string, string> = {
	pending: "bg-gray-100 text-gray-800",
	sent: "bg-sky-100 text-sky-800",
	confirmed: "bg-emerald-100 text-emerald-800",
	withdrawn: "bg-rose-100 text-rose-800",
	expired: "bg-amber-100 text-amber-800",
	bounced: "bg-rose-100 text-rose-800",
};

function fmtDate(ts: number | null): string {
	if (!ts) return "—";
	return new Date(ts * 1000).toLocaleString("nl-NL", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export default async function HerzieningPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string; preview?: string }>;
}) {
	const params = await searchParams;
	const statusFilter = params.status ?? "all";
	const previewId = params.preview ? Number(params.preview) : null;

	const drafts = sqlite
		.prepare("SELECT * FROM claim_reconfirmation_drafts ORDER BY created_at DESC, id DESC")
		.all() as DraftRow[];

	const counts: Record<string, number> = {};
	for (const d of drafts) counts[d.status] = (counts[d.status] ?? 0) + 1;

	const filtered =
		statusFilter === "all" ? drafts : drafts.filter((d) => d.status === statusFilter);

	const previewDraft = previewId !== null ? (drafts.find((d) => d.id === previewId) ?? null) : null;

	return (
		<div className="space-y-6">
			<div>
				<div className="text-xs text-gray-500">
					<Link href="/admin" className="hover:text-gray-900">
						Admin
					</Link>{" "}
					/{" "}
					<Link href="/admin/claims" className="hover:text-gray-900">
						Claims
					</Link>{" "}
					/ Herziening
				</div>
				<h1 className="mt-1 text-2xl font-bold text-gray-900">Claim-herziening</h1>
				<p className="mt-1 text-sm text-gray-600">
					Herzienings-mails voor de 198 magic-link claims uit april 2026 die mogelijk door email
					security-scanners zijn geactiveerd. Eigenaren krijgen per mail de keuze om te bevestigen
					of in te trekken. Niet bevestigd na 30 dagen = auto-revoke.
				</p>
			</div>

			{/* Stats */}
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
				{(["pending", "sent", "confirmed", "withdrawn", "expired", "bounced"] as const).map((s) => (
					<Link
						key={s}
						href={`?status=${s}`}
						className={`rounded-md p-3 ${STATUS_COLOR[s]} ${
							statusFilter === s ? "ring-2 ring-offset-2 ring-gray-900" : ""
						}`}
					>
						<p className="text-xs font-medium opacity-80">{STATUS_LABEL[s]}</p>
						<p className="mt-1 text-2xl font-bold">{counts[s] ?? 0}</p>
					</Link>
				))}
			</div>

			{/* Filter + bulk actions */}
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap gap-2">
					<Link
						href="?"
						className={`rounded-md px-3 py-1.5 text-sm ${
							statusFilter === "all"
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						Alle ({drafts.length})
					</Link>
				</div>

				{(counts.pending ?? 0) > 0 && (
					<form method="POST" action="/api/admin/claims/reconfirmation/send-all">
						<button
							type="submit"
							className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
						>
							Verstuur alle {counts.pending} pending mails
						</button>
					</form>
				)}
			</div>

			{/* Drafts table */}
			<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200">
					<thead className="bg-gray-50">
						<tr>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Bedrijf
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naar
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Status
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Verstuurd
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Acties
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{filtered.length === 0 ? (
							<tr>
								<td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-500">
									Geen drafts in deze filter.
								</td>
							</tr>
						) : (
							filtered.map((d) => (
								<tr key={d.id}>
									<td className="px-4 py-2 text-sm text-gray-900">{d.business_name}</td>
									<td className="px-4 py-2 text-sm text-gray-700">
										<div>{d.to_name ?? "—"}</div>
										<div className="text-xs text-gray-500">{d.to_email}</div>
									</td>
									<td className="px-4 py-2">
										<span
											className={`inline-block rounded px-2 py-1 text-xs font-medium ${STATUS_COLOR[d.status]}`}
										>
											{STATUS_LABEL[d.status] ?? d.status}
										</span>
									</td>
									<td className="px-4 py-2 text-xs text-gray-500">{fmtDate(d.sent_at)}</td>
									<td className="px-4 py-2 text-xs">
										<Link
											href={`?status=${statusFilter}&preview=${d.id}`}
											className="text-sky-700 underline hover:text-sky-900"
										>
											Preview
										</Link>
										{d.status === "pending" && (
											<>
												{" · "}
												<form
													method="POST"
													action={`/api/admin/claims/reconfirmation/send/${d.id}`}
													className="inline"
												>
													<button
														type="submit"
														className="text-emerald-700 underline hover:text-emerald-900"
													>
														Verstuur nu
													</button>
												</form>
											</>
										)}
									</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>

			{/* Preview modal */}
			{previewDraft && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
					<div className="relative w-full max-w-2xl rounded-lg bg-white shadow-xl">
						<div className="border-b border-gray-200 px-6 py-4">
							<div className="flex items-baseline justify-between">
								<h2 className="text-lg font-semibold text-gray-900">Mail-preview</h2>
								<Link
									href={`?status=${statusFilter}`}
									className="text-sm text-gray-500 hover:text-gray-900"
								>
									Sluiten
								</Link>
							</div>
							<p className="mt-1 text-xs text-gray-500">
								Naar: {previewDraft.to_email} · Bedrijf: {previewDraft.business_name}
							</p>
						</div>
						<div className="max-h-[70vh] overflow-y-auto px-6 py-4">
							<div className="border-b border-gray-100 pb-3">
								<p className="text-xs font-medium uppercase text-gray-500">Onderwerp</p>
								<p className="mt-1 text-sm font-medium text-gray-900">
									{previewDraft.subject_rendered}
								</p>
							</div>
							<div className="mt-4">
								<p className="text-xs font-medium uppercase text-gray-500">Inhoud</p>
								<pre className="mt-2 whitespace-pre-wrap rounded bg-gray-50 p-4 font-sans text-sm text-gray-800">
									{previewDraft.body_rendered}
								</pre>
							</div>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
