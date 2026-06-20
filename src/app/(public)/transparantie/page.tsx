import statsJson from "@/data/work-stats.json";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { Metadata } from "next";
import Link from "next/link";

interface DbCounts {
	businesses_total: number;
	claims_total: number;
	articles_total: number;
	articles_by_category: Record<string, number>;
	news_published: number;
	events_total: number;
	press_sends_total: number;
	press_sends_published: number;
	claim_reconfirmation_drafts_total: number;
	claim_reconfirmation_drafts_sent: number;
	claim_reconfirmation_drafts_confirmed: number;
	claim_reconfirmation_drafts_withdrawn: number;
	outreach_drafts_total: number;
	outreach_gastposts_total: number;
	outreach_gastposts_pitched: number;
	messages_outgoing: number;
	messages_incoming: number;
}

interface WorkStats {
	last_updated: string;
	tracking_started: string | null;
	first_prompt: string | null;
	first_commit_date: string | null;
	project_started: string;
	totals: {
		hours_tracked: number;
		hours_estimated_pre_tracking: number | null;
		sessions: number;
		user_prompts: number;
		assistant_responses: number;
		tokens_input: number;
		tokens_output: number;
		tokens_cache_read: number;
		tokens_cache_create: number;
		commits_total: number;
		commits_by_type: Record<string, number>;
		db_counts: DbCounts | null;
	};
	daily: Array<{
		date: string;
		hours: number;
		user_prompts: number;
		assistant_responses: number;
		output_tokens: number;
		commits: number;
	}>;
	notes: string[];
}

function loadStats(): WorkStats {
	return statsJson as WorkStats;
}

function fmt(n: number): string {
	return n.toLocaleString("nl-NL");
}

function fmtDate(iso: string): string {
	const d = new Date(iso);
	return d.toLocaleDateString("nl-NL", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtDateTime(iso: string): string {
	const d = new Date(iso);
	return d.toLocaleString("nl-NL", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

const description =
	"Hoeveel tijd, AI-prompts, commits, mails en publicaties gaan er in dit project — openbaar bijgehouden. Onderdeel van het transparantie-experiment.";

export const metadata: Metadata = {
	title: "Transparantie — wat gaat er in dit project",
	description,
	alternates: { canonical: "/transparantie" },
	robots: { index: true, follow: true },
	openGraph: {
		title: "Transparantie — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/transparantie`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
	},
	twitter: {
		card: "summary",
		title: "Transparantie — Ondernemen in de Kempen",
		description,
	},
};

export default async function TransparantiePage() {
	await trackPageView("/transparantie");

	const stats = loadStats();
	const t = stats.totals;
	const db = t.db_counts;

	const promptsPerHour = t.hours_tracked > 0 ? Math.round(t.user_prompts / t.hours_tracked) : 0;

	return (
		<div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-3xl font-bold tracking-tight text-gray-900">
				Transparantie — wat gaat er in dit project
			</h1>
			<p className="mt-4 text-sm text-gray-500">
				Laatst bijgewerkt: {fmtDateTime(stats.last_updated)}
			</p>

			<div className="mt-6 space-y-6 text-gray-700">
				<p>
					Ondernemenindekempen.nl is een side-project waarin ik openlijk uitprobeer hoever je komt
					met AI-tools — bewust het tegenovergestelde van "AI-content humanizen". Deze pagina toont
					in cijfers waar de tijd en het werk in gaat. Geen marketing-cijfers, geen
					ronding-tot-mooie-grafiek. Het script dat dit aggregeert staat open-source in{" "}
					<Link
						href="https://github.com/RichardTheuws/ondernemenindekempen/blob/main/scripts/aggregate-work-stats.ts"
						className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
					>
						scripts/aggregate-work-stats.ts
					</Link>
					.
				</p>
				<p className="text-sm text-gray-600">
					Project gestart {fmtDate(stats.project_started)}.
					{stats.tracking_started
						? ` Tijdregistratie sinds ${fmtDate(stats.tracking_started)}.`
						: null}
					{stats.first_prompt
						? ` Eerste AI-prompt gemeten op ${fmtDate(stats.first_prompt)}.`
						: null}
				</p>
			</div>

			{/* Inspanning */}
			<section className="mt-10">
				<h2 className="text-lg font-semibold text-gray-900">Inspanning</h2>
				<div className="mt-3 overflow-x-auto">
					<table className="w-full min-w-[560px] border-collapse text-sm">
						<tbody className="divide-y divide-gray-200">
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">
									Geregistreerde tijd in dit project
								</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									{t.hours_tracked} uur over {t.sessions} sessies
								</td>
							</tr>
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">Prompts naar Claude</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									{fmt(t.user_prompts)}
								</td>
							</tr>
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">Antwoorden van Claude</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									{fmt(t.assistant_responses)}
								</td>
							</tr>
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">
									Door Claude geproduceerde tokens (≈ uitgaande tekst)
								</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									{fmt(t.tokens_output)}
								</td>
							</tr>
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">
									Hergebruikte context-tokens (cache-read, ≈ herhaalde context)
								</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									{fmt(t.tokens_cache_read)}
								</td>
							</tr>
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">Prompt-ratio</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									≈ {promptsPerHour} prompts per uur
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</section>

			{/* Code */}
			<section className="mt-10">
				<h2 className="text-lg font-semibold text-gray-900">Code</h2>
				<div className="mt-3 overflow-x-auto">
					<table className="w-full min-w-[480px] border-collapse text-sm">
						<tbody className="divide-y divide-gray-200">
							<tr>
								<td className="py-3 pr-4 align-top text-gray-700">Commits totaal</td>
								<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
									{fmt(t.commits_total)}
								</td>
							</tr>
							{Object.entries(t.commits_by_type)
								.sort((a, b) => b[1] - a[1])
								.map(([type, count]) => (
									<tr key={type}>
										<td className="py-3 pr-4 align-top text-gray-700 pl-4">— {type}</td>
										<td className="py-3 pr-0 align-top text-right text-gray-900">{fmt(count)}</td>
									</tr>
								))}
						</tbody>
					</table>
				</div>
				<p className="mt-3 text-xs text-gray-500">
					Conventional-commit-prefix bepaalt de categorie (feat/fix/chore/docs/refactor/etc).
					Volledige geschiedenis is publiek op{" "}
					<Link
						href="https://github.com/RichardTheuws/ondernemenindekempen"
						className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
					>
						github.com/RichardTheuws/ondernemenindekempen
					</Link>
					.
				</p>
			</section>

			{/* Resultaat op de site */}
			{db ? (
				<section className="mt-10">
					<h2 className="text-lg font-semibold text-gray-900">Wat staat er op de site</h2>
					<div className="mt-3 overflow-x-auto">
						<table className="w-full min-w-[480px] border-collapse text-sm">
							<tbody className="divide-y divide-gray-200">
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">Bedrijven in de gids</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.businesses_total)}
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">
										Claims (geregistreerd, incl. herziening)
									</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.claims_total)}
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">
										Kennisbank-artikelen (gepubliceerd)
									</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.articles_total)}
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">
										Nieuwsberichten en evenementen
									</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.news_published + db.events_total)}
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</section>
			) : null}

			{/* Communicatie */}
			{db ? (
				<section className="mt-10">
					<h2 className="text-lg font-semibold text-gray-900">
						Naar buiten gestuurde communicatie
					</h2>
					<div className="mt-3 overflow-x-auto">
						<table className="w-full min-w-[560px] border-collapse text-sm">
							<tbody className="divide-y divide-gray-200">
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">
										Persmails (regionale en vakmedia)
									</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.press_sends_total)} verzonden, {fmt(db.press_sends_published)}{" "}
										gepubliceerd
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">
										Herzieningsmails (april-claim-correctie)
									</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.claim_reconfirmation_drafts_sent)} verzonden,{" "}
										{fmt(db.claim_reconfirmation_drafts_confirmed)} bevestigd,{" "}
										{fmt(db.claim_reconfirmation_drafts_withdrawn)} ingetrokken
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">Gastpost-pitches</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.outreach_gastposts_pitched)} verzonden van{" "}
										{fmt(db.outreach_gastposts_total)} opgesteld
									</td>
								</tr>
								<tr>
									<td className="py-3 pr-4 align-top text-gray-700">
										Individuele berichten (in/uit)
									</td>
									<td className="py-3 pr-0 align-top text-right font-medium text-gray-900">
										{fmt(db.messages_outgoing)} uit / {fmt(db.messages_incoming)} in
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</section>
			) : null}

			{/* Daily breakdown */}
			<section className="mt-10">
				<h2 className="text-lg font-semibold text-gray-900">Per dag (laatste 14)</h2>
				<div className="mt-3 overflow-x-auto">
					<table className="w-full min-w-[640px] border-collapse text-sm">
						<thead>
							<tr className="border-b border-gray-300 text-left text-xs uppercase tracking-wide text-gray-600">
								<th className="py-2 pr-4 font-medium">Datum</th>
								<th className="py-2 pr-4 font-medium text-right">Uren</th>
								<th className="py-2 pr-4 font-medium text-right">Prompts</th>
								<th className="py-2 pr-4 font-medium text-right">Antwoorden</th>
								<th className="py-2 pr-0 font-medium text-right">Commits</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{stats.daily
								.slice(-14)
								.reverse()
								.map((d) => (
									<tr key={d.date}>
										<td className="py-2 pr-4 text-gray-700">{fmtDate(d.date)}</td>
										<td className="py-2 pr-4 text-right text-gray-900">
											{d.hours > 0 ? d.hours.toFixed(1) : "—"}
										</td>
										<td className="py-2 pr-4 text-right text-gray-900">
											{d.user_prompts > 0 ? fmt(d.user_prompts) : "—"}
										</td>
										<td className="py-2 pr-4 text-right text-gray-900">
											{d.assistant_responses > 0 ? fmt(d.assistant_responses) : "—"}
										</td>
										<td className="py-2 pr-0 text-right text-gray-900">
											{d.commits > 0 ? fmt(d.commits) : "—"}
										</td>
									</tr>
								))}
						</tbody>
					</table>
				</div>
			</section>

			{/* Methode + privacy */}
			<section className="mt-10">
				<h2 className="text-lg font-semibold text-gray-900">Methode en privacy</h2>
				<ul className="mt-3 list-disc space-y-2 pl-6 text-sm text-gray-700">
					{stats.notes.map((note) => (
						<li key={note}>{note}</li>
					))}
					<li>
						Wat we publiceren zijn alleen aggregaten: aantallen per dag of totalen. Geen
						prompt-inhoud, geen mail-tekst, geen ontvanger-data, geen IP-adressen, geen exacte
						tijdstippen. De volledige meet-methode staat in het{" "}
						<Link
							href="https://github.com/RichardTheuws/ondernemenindekempen/blob/main/scripts/aggregate-work-stats.ts"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							aggregator-script
						</Link>
						.
					</li>
					<li>
						Privacy van bezoekers van deze site staat los van deze pagina — die wordt uitgelegd op{" "}
						<Link
							href="/privacy"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							privacy
						</Link>
						. De AI-rolverdeling staat op{" "}
						<Link
							href="/over-ai"
							className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						>
							over AI
						</Link>
						.
					</li>
				</ul>
			</section>
		</div>
	);
}
