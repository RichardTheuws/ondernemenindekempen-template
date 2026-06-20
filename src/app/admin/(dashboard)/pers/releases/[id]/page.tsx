import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SelectAllContacts } from "./select-all-contacts";
import { SendActions } from "./send-actions";

export const metadata: Metadata = {
	title: "Persbericht — Admin",
};

interface ReleaseRow {
	id: number;
	title: string;
	subtitle: string | null;
	content: string;
	image_url: string | null;
	status: string;
	sent_at: number | null;
	created_at: number;
}

interface SendRow {
	id: number;
	press_contact_id: number;
	organization: string;
	contact_name: string | null;
	email: string | null;
	sent_at: number | null;
	status: string;
	response_notes: string | null;
	published_url: string | null;
}

interface ContactRow {
	id: number;
	organization: string;
	contact_name: string | null;
	email: string | null;
	tier: number;
	type: string;
}

const SEND_STATUS_LABELS: Record<string, string> = {
	pending: "Wachtend",
	sent: "Verstuurd",
	bounced: "Bounced",
	opened: "Geopend",
	responded: "Gereageerd",
	published: "Gepubliceerd",
};

const SEND_STATUS_COLORS: Record<string, string> = {
	pending: "bg-gray-100 text-gray-600",
	sent: "bg-blue-100 text-blue-800",
	bounced: "bg-red-100 text-red-700",
	opened: "bg-amber-100 text-amber-800",
	responded: "bg-purple-100 text-purple-800",
	published: "bg-emerald-100 text-emerald-800",
};

export default async function ReleaseDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const release = sqlite.prepare("SELECT * FROM press_releases WHERE id = ?").get(Number(id)) as
		| ReleaseRow
		| undefined;

	if (!release) notFound();

	const sendsForRelease = sqlite
		.prepare(
			`SELECT ps.*, pc.organization, pc.contact_name, pc.email
			 FROM press_sends ps
			 JOIN press_contacts pc ON pc.id = ps.press_contact_id
			 WHERE ps.press_release_id = ?
			 ORDER BY
				CASE ps.status
					WHEN 'published' THEN 1
					WHEN 'responded' THEN 2
					WHEN 'opened' THEN 3
					WHEN 'sent' THEN 4
					WHEN 'bounced' THEN 5
					WHEN 'pending' THEN 6
				END,
				pc.organization ASC`,
		)
		.all(Number(id)) as SendRow[];

	// Contacts not yet sent to
	const sentContactIds = sendsForRelease.map((s) => s.press_contact_id);
	const allContacts = sqlite
		.prepare(
			"SELECT id, organization, contact_name, email, tier, type FROM press_contacts WHERE status = 'active' AND email IS NOT NULL AND email != '' ORDER BY tier ASC, organization ASC",
		)
		.all() as ContactRow[];
	const availableContacts = allContacts.filter((c) => !sentContactIds.includes(c.id));

	const statusCounts = {
		sent: sendsForRelease.filter((s) => s.status === "sent").length,
		bounced: sendsForRelease.filter((s) => s.status === "bounced").length,
		responded: sendsForRelease.filter((s) => s.status === "responded").length,
		published: sendsForRelease.filter((s) => s.status === "published").length,
	};

	// Parse content into structured blocks
	function renderContent(text: string) {
		const blocks = text.split(/\n\n+/);
		const elements: React.ReactNode[] = [];
		let inNoteSection = false;

		for (let i = 0; i < blocks.length; i++) {
			const block = blocks[i].trim();
			if (!block) continue;

			// --- separator → start of noot section
			if (block === "---") {
				inNoteSection = true;
				elements.push(<hr key={i} className="my-6 border-t-2 border-[#0C7ABF]" />);
				continue;
			}

			// ALL CAPS line → section header
			if (/^[A-Z\s]{6,}$/.test(block) && !block.includes("•")) {
				elements.push(
					<h3
						key={i}
						className="mt-8 mb-3 text-sm font-bold uppercase tracking-widest text-[#0C7ABF]"
					>
						{block}
					</h3>,
				);
				continue;
			}

			// Lines starting with • → bullet list
			if (block.includes("\n•") || block.startsWith("•")) {
				const items = block.split("\n").filter((l) => l.startsWith("•"));
				elements.push(
					<ul key={i} className="my-3 space-y-1.5 pl-1">
						{items.map((item, j) => (
							<li
								key={`${i}-${j}-${item}`}
								className="flex gap-2 text-[15px] leading-relaxed text-gray-700"
							>
								<span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0C7ABF]" />
								<span>{item.replace(/^•\s*/, "")}</span>
							</li>
						))}
					</ul>,
				);
				continue;
			}

			// Numbered list (1. 2. 3.)
			if (/^\d+\.\s/.test(block) && block.includes("\n")) {
				const items = block.split("\n").filter((l) => /^\d+\.\s/.test(l));
				elements.push(
					<ol key={i} className="my-3 space-y-1.5 pl-1">
						{items.map((item, j) => (
							<li
								key={`${i}-${j}-${item}`}
								className="flex gap-3 text-[15px] leading-relaxed text-gray-700"
							>
								<span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0C7ABF] text-[11px] font-bold text-white">
									{j + 1}
								</span>
								<span>{item.replace(/^\d+\.\s*/, "")}</span>
							</li>
						))}
					</ol>,
				);
				continue;
			}

			// Quoted text (lines with "..." quotes at the start)
			if (block.startsWith('"') || block.startsWith("\u201c")) {
				elements.push(
					<blockquote
						key={i}
						className="my-4 border-l-4 border-[#0C7ABF] bg-[#FDF8F3] py-3 pl-4 pr-4 text-[15px] italic leading-relaxed text-gray-800"
					>
						{block}
					</blockquote>,
				);
				continue;
			}

			// Noot section → smaller, muted styling
			if (inNoteSection) {
				elements.push(
					<p key={i} className="text-[13px] leading-relaxed text-gray-500">
						{block.split("\n").map((line, j) => (
							<span key={`${i}-line-${j}-${line}`}>
								{j > 0 && <br />}
								{line.startsWith("E-mail:") ||
								line.startsWith("Telefoon:") ||
								line.startsWith("Website:") ? (
									<span className="text-gray-600">{line}</span>
								) : line.startsWith("Noot voor de redactie") ? (
									<strong className="text-gray-700">{line}</strong>
								) : line.startsWith("Voor meer informatie") || line.startsWith("Richard Theuws") ? (
									<span>{line}</span>
								) : (
									line
								)}
							</span>
						))}
					</p>,
				);
				continue;
			}

			// Regular paragraph — detect inline quotes
			const parts = block.split(/(\"[^\"]+\")/g);
			const hasQuote = parts.length > 1;
			if (
				(hasQuote && block.includes("zegt")) ||
				(hasQuote && block.includes("legt")) ||
				(hasQuote && block.includes("aldus"))
			) {
				// Paragraph with inline quote → render as blockquote
				elements.push(
					<blockquote
						key={i}
						className="my-4 border-l-4 border-[#0C7ABF] bg-[#FDF8F3] py-3 pl-4 pr-4 text-[15px] italic leading-relaxed text-gray-800"
					>
						{block}
					</blockquote>,
				);
				continue;
			}

			// Default paragraph
			elements.push(
				<p key={i} className="text-[15px] leading-relaxed text-gray-700">
					{block}
				</p>,
			);
		}

		return elements;
	}

	const releaseDate = new Date(release.created_at * 1000).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});

	const STATUS_BADGE: Record<string, { label: string; color: string }> = {
		draft: { label: "Concept", color: "bg-gray-100 text-gray-700 border-gray-200" },
		sent: { label: "Verstuurd", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
		archived: { label: "Gearchiveerd", color: "bg-gray-50 text-gray-500 border-gray-200" },
	};
	const badge = STATUS_BADGE[release.status] ?? STATUS_BADGE.draft;

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-4">
					<Link href="/admin/pers/releases" className="text-sm text-gray-500 hover:text-gray-700">
						Persberichten
					</Link>
					<span className="text-gray-300">/</span>
					<span className="text-sm text-gray-500">#{release.id}</span>
				</div>
				<span
					className={`inline-block rounded-full border px-3 py-1 text-xs font-medium ${badge.color}`}
				>
					{badge.label}
				</span>
			</div>

			{/* Press release preview — magazine-style layout */}
			<article className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				{/* Hero image */}
				{release.image_url && (
					<div className="relative">
						<img
							src={release.image_url}
							alt={release.title}
							width={1200}
							height={675}
							className="h-auto w-full"
						/>
						<div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
						<div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
							<p className="text-xs font-medium uppercase tracking-widest text-white/70">
								Persbericht
							</p>
							<h1 className="mt-1 text-xl font-bold leading-tight text-white sm:text-2xl">
								{release.title}
							</h1>
							{release.subtitle && (
								<p className="mt-2 text-sm leading-snug text-white/80 sm:text-base">
									{release.subtitle}
								</p>
							)}
						</div>
					</div>
				)}

				{/* Content area */}
				<div className="mx-auto max-w-2xl px-6 py-8 sm:px-8">
					{/* Dateline + meta */}
					{!release.image_url && (
						<>
							<p className="text-xs font-medium uppercase tracking-widest text-[#0C7ABF]">
								Persbericht
							</p>
							<h1 className="mt-2 text-2xl font-bold leading-tight text-gray-900">
								{release.title}
							</h1>
							{release.subtitle && (
								<p className="mt-2 text-base text-gray-500">{release.subtitle}</p>
							)}
						</>
					)}
					<div className="mb-6 mt-4 flex items-center gap-3 border-b border-gray-100 pb-4">
						<img
							src="/theuws-logo.svg"
							alt="Ondernemen in de Kempen"
							width={20}
							height={20}
							className="h-5 w-5 opacity-60"
						/>
						<span className="text-xs text-gray-400">Ondernemen in de Kempen · {releaseDate}</span>
					</div>

					{/* Rendered content */}
					<div className="space-y-3">{renderContent(release.content)}</div>
				</div>
			</article>

			{/* Stats */}
			{sendsForRelease.length > 0 && (
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
					<div className="rounded-lg border border-gray-200 bg-white p-3 text-center">
						<p className="text-xl font-bold text-blue-600">{statusCounts.sent}</p>
						<p className="text-xs text-gray-500">Verstuurd</p>
					</div>
					<div className="rounded-lg border border-gray-200 bg-white p-3 text-center">
						<p className="text-xl font-bold text-purple-600">{statusCounts.responded}</p>
						<p className="text-xs text-gray-500">Gereageerd</p>
					</div>
					<div className="rounded-lg border border-gray-200 bg-white p-3 text-center">
						<p className="text-xl font-bold text-emerald-600">{statusCounts.published}</p>
						<p className="text-xs text-gray-500">Gepubliceerd</p>
					</div>
					<div className="rounded-lg border border-gray-200 bg-white p-3 text-center">
						<p className="text-xl font-bold text-red-500">{statusCounts.bounced}</p>
						<p className="text-xs text-gray-500">Bounced</p>
					</div>
				</div>
			)}

			{/* Send to new contacts */}
			{availableContacts.length > 0 && release.status !== "archived" && (
				<details className="rounded-lg border border-gray-200 bg-white">
					<summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50">
						Versturen naar contacten ({availableContacts.length} beschikbaar)
					</summary>
					<form
						action="/api/admin/pers/send"
						method="POST"
						className="border-t border-gray-200 px-4 py-4"
					>
						<input type="hidden" name="release_id" value={release.id} />
						<SelectAllContacts contacts={availableContacts} />
					</form>
				</details>
			)}

			{/* Send tracking */}
			{sendsForRelease.length > 0 && (
				<div className="space-y-2">
					<h2 className="text-lg font-semibold text-gray-900">Verzendoverzicht</h2>
					{sendsForRelease.map((send) => (
						<div key={send.id} className="rounded-lg border border-gray-200 bg-white px-4 py-3">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div>
									<div className="flex items-center gap-2">
										<span className="text-sm font-medium text-gray-900">{send.organization}</span>
										<span
											className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
												SEND_STATUS_COLORS[send.status] ?? "bg-gray-100 text-gray-600"
											}`}
										>
											{SEND_STATUS_LABELS[send.status] ?? send.status}
										</span>
									</div>
									<div className="mt-0.5 text-xs text-gray-400">
										{send.contact_name && <span>{send.contact_name} · </span>}
										{send.email}
										{send.sent_at &&
											` · ${new Date(send.sent_at * 1000).toLocaleDateString("nl-NL")}`}
									</div>
									{send.response_notes && (
										<p className="mt-1 text-xs italic text-gray-500">{send.response_notes}</p>
									)}
									{send.published_url && (
										<a
											href={send.published_url}
											target="_blank"
											rel="noopener noreferrer"
											className="mt-1 block text-xs text-blue-600 hover:underline"
										>
											{send.published_url}
										</a>
									)}
								</div>
								<SendActions sendId={send.id} currentStatus={send.status} />
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
