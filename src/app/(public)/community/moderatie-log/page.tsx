import ModerationLogFilters from "@/app/(public)/community/moderatie-log/filters";
import {
	MODERATION_ACTIONS,
	MODERATION_ACTION_LABELS,
	type ModerationAction,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Moderatie-log",
	description:
		"Transparant overzicht van moderator-acties op de OidK-community en Vraag & aanbod: wat is verborgen, verplaatst of gesloten, en waarom.",
};

const LIMIT = 100;

type PageProps = {
	searchParams: Promise<{ actor?: string; action?: string }>;
};

interface LogRow {
	id: number;
	actor_id: number;
	actor_name: string | null;
	actor_role: "admin" | "moderator" | "system";
	target_type: "thread" | "comment" | "listing" | "user_profile" | "category";
	target_id: number;
	action: ModerationAction;
	reason_code: string;
	reason_public_text: string;
	created_at: number;
}

export default async function ModerationLogPage({ searchParams }: PageProps) {
	const params = await searchParams;
	const actorFilter = params.actor?.trim() || null;
	const actionFilter = (MODERATION_ACTIONS as readonly string[]).includes(params.action ?? "")
		? (params.action as ModerationAction)
		: null;

	const where: string[] = [];
	const args: (string | number)[] = [];
	if (actorFilter) {
		where.push("u.name LIKE ?");
		args.push(`%${actorFilter}%`);
	}
	if (actionFilter) {
		where.push("m.action = ?");
		args.push(actionFilter);
	}
	const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

	const rows = (() => {
		try {
			return sqlite
				.prepare(
					`SELECT m.id, m.actor_id, u.name AS actor_name, m.actor_role,
					        m.target_type, m.target_id, m.action, m.reason_code,
					        m.reason_public_text, m.created_at
					   FROM moderation_log m
					   LEFT JOIN profile_users u ON u.id = m.actor_id
					   ${whereSql}
					   ORDER BY m.created_at DESC
					   LIMIT ?`,
				)
				.all(...args, LIMIT) as LogRow[];
		} catch {
			return [] as LogRow[];
		}
	})();

	// Collect distinct actor names for filter.
	const actorOptions = (() => {
		try {
			return sqlite
				.prepare(
					`SELECT DISTINCT u.name
					   FROM moderation_log m
					   JOIN profile_users u ON u.id = m.actor_id
					   ORDER BY u.name ASC`,
				)
				.all() as Array<{ name: string }>;
		} catch {
			return [] as Array<{ name: string }>;
		}
	})();

	return (
		<section aria-labelledby="modlog-title" className="mx-auto max-w-3xl">
			<h1 id="modlog-title" className="text-2xl font-bold text-gray-900 sm:text-3xl">
				Moderatie-log
			</h1>
			<p className="mt-2 text-sm text-gray-600">
				Transparant overzicht van moderatoren-acties. We houden bij wat we verbergen, verplaatsen of
				sluiten — en waarom. De auteur van de content blijft anoniem, de moderator staat erbij zodat
				je weet wie de beslissing nam. Vragen?{" "}
				<Link href="/contact" className="font-medium text-[#0C7ABF] underline">
					Neem contact op
				</Link>
				.
			</p>

			<div className="mt-6">
				<ModerationLogFilters
					actors={actorOptions.map((a) => a.name)}
					currentActor={actorFilter}
					currentAction={actionFilter}
				/>
			</div>

			{rows.length === 0 ? (
				<p className="mt-8 rounded-lg border border-gray-200 bg-[#FDF8F3] p-6 text-center text-sm text-gray-700">
					Geen moderatie-acties in deze weergave.
				</p>
			) : (
				<ul className="mt-6 space-y-3">
					{rows.map((r) => (
						<li key={r.id} className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
							<div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
								<time dateTime={new Date(r.created_at * 1000).toISOString()}>
									{new Date(r.created_at * 1000).toLocaleString("nl-NL", {
										dateStyle: "medium",
										timeStyle: "short",
									})}
								</time>
								<span>·</span>
								<span className="rounded bg-gray-100 px-2 py-0.5">{r.target_type}</span>
							</div>
							<p className="mt-2 text-sm text-gray-900">
								<strong>Actie:</strong> {MODERATION_ACTION_LABELS[r.action]}
							</p>
							{r.reason_public_text && r.reason_public_text !== "(geen publieke toelichting)" ? (
								<p className="mt-1 text-sm italic text-gray-700">"{r.reason_public_text}"</p>
							) : null}
							<p className="mt-1 text-xs text-gray-500">
								Moderator: <strong>{r.actor_name ?? "systeem"}</strong>
							</p>
						</li>
					))}
				</ul>
			)}
			<p className="mt-8 text-xs text-gray-400">
				Laatste {rows.length} acties getoond (max {LIMIT}).
			</p>
		</section>
	);
}
