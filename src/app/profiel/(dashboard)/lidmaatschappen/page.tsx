import { db } from "@/lib/db";
import { businesses, claims } from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { getBusinessMemberships, getSelectableAssociations } from "@/lib/verenigingen/queries";
import { ASSOCIATION_SECTIONS, SECTION_LABELS } from "@/lib/verenigingen/types";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { addMembership, removeMembership } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Lidmaatschappen | Mijn Profiel",
	robots: { index: false, follow: false },
};

const FEEDBACK: Record<string, { ok: boolean; text: string }> = {
	toegevoegd: { ok: true, text: "Lidmaatschap toegevoegd." },
	verwijderd: { ok: true, text: "Lidmaatschap verwijderd." },
	bestond: { ok: true, text: "Je was al lid van deze vereniging." },
	ongeldig: { ok: false, text: "Ongeldige aanvraag." },
	geenrecht: { ok: false, text: "Je hebt geen beheerrecht over dit bedrijf." },
	onbekend: { ok: false, text: "Deze vereniging bestaat niet (meer)." },
	max: { ok: false, text: "Je hebt het maximum aantal lidmaatschappen bereikt." },
};

export default async function LidmaatschappenPage({
	searchParams,
}: {
	searchParams: Promise<{ ok?: string; fout?: string }>;
}) {
	const user = await validateProfileSession();
	if (!user) redirect("/profiel/login");

	const { ok, fout } = await searchParams;
	const feedback = ok ? FEEDBACK[ok] : fout ? FEEDBACK[fout] : null;

	// Goedgekeurde bedrijf-claims van deze gebruiker.
	const businessClaims = db
		.select({ id: businesses.id, name: businesses.name, slug: businesses.slug })
		.from(claims)
		.innerJoin(businesses, eq(claims.entityId, businesses.id))
		.where(
			and(
				eq(claims.claimantId, user.id),
				eq(claims.entityType, "business"),
				eq(claims.status, "approved"),
			),
		)
		.all();

	const selectable = getSelectableAssociations();

	return (
		<div>
			<h1 className="text-2xl font-bold text-gray-900">Lidmaatschappen</h1>
			<p className="mt-1 text-sm text-gray-500">
				Geef aan van welke ondernemersverenigingen je bedrijf lid is. Je verschijnt dan in de
				ledenlijst op de pagina van die vereniging.
			</p>

			{feedback && (
				<div
					className={`mt-4 rounded-lg border p-3 text-sm ${
						feedback.ok
							? "border-emerald-200 bg-emerald-50 text-emerald-800"
							: "border-red-200 bg-red-50 text-red-800"
					}`}
				>
					{feedback.text}
				</div>
			)}

			{businessClaims.length === 0 ? (
				<div className="mt-6 rounded-xl bg-white p-6 text-center shadow-sm">
					<p className="text-sm text-gray-600">
						Je hebt nog geen bedrijf in beheer. Lidmaatschappen koppel je aan een geclaimd
						bedrijfsprofiel.
					</p>
					<Link
						href="/profiel-claimen/zoeken"
						className="mt-4 inline-block rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0a6aa8]"
					>
						Bedrijf in beheer nemen
					</Link>
				</div>
			) : (
				<div className="mt-6 space-y-6">
					{businessClaims.map((biz) => {
						const memberships = getBusinessMemberships(biz.id);
						const currentIds = new Set(memberships.map((m) => m.associationId));
						const available = selectable.filter((a) => !currentIds.has(a.id));

						return (
							<section key={biz.id} className="rounded-xl bg-white p-5 shadow-sm">
								<h2 className="text-lg font-semibold text-gray-900">{biz.name}</h2>

								{/* Huidige lidmaatschappen */}
								{memberships.length > 0 ? (
									<ul className="mt-3 space-y-2">
										{memberships.map((m) => (
											<li
												key={m.associationId}
												className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2"
											>
												<div className="min-w-0">
													<Link
														href={`/ondernemersverenigingen/${m.associationSlug}`}
														className="text-sm font-medium text-gray-900 hover:text-[#0A6BA8]"
													>
														{m.associationName}
													</Link>
													<span className="ml-2 text-xs text-gray-400">
														{m.status === "confirmed" ? "bevestigd" : "niet bevestigd"}
													</span>
												</div>
												<form action={removeMembership}>
													<input type="hidden" name="businessId" value={biz.id} />
													<input type="hidden" name="associationId" value={m.associationId} />
													<button
														type="submit"
														className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
													>
														Verwijderen
													</button>
												</form>
											</li>
										))}
									</ul>
								) : (
									<p className="mt-3 text-sm text-gray-500">Nog geen lidmaatschappen gekoppeld.</p>
								)}

								{/* Toevoegen */}
								{available.length > 0 && (
									<form action={addMembership} className="mt-4 flex flex-wrap items-end gap-3">
										<input type="hidden" name="businessId" value={biz.id} />
										<div className="min-w-0 flex-1">
											<label
												htmlFor={`assoc-${biz.id}`}
												className="block text-xs font-medium text-gray-700"
											>
												Vereniging toevoegen
											</label>
											<select
												id={`assoc-${biz.id}`}
												name="associationId"
												required
												defaultValue=""
												className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
											>
												<option value="" disabled>
													Kies een vereniging…
												</option>
												{ASSOCIATION_SECTIONS.filter((section) =>
													available.some((a) => a.section === section),
												).map((section) => (
													<optgroup key={section} label={SECTION_LABELS[section]}>
														{available
															.filter((a) => a.section === section)
															.map((a) => (
																<option key={a.id} value={a.id}>
																	{a.name}
																</option>
															))}
													</optgroup>
												))}
											</select>
										</div>
										<button
											type="submit"
											className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0a6aa8]"
										>
											Toevoegen
										</button>
									</form>
								)}
							</section>
						);
					})}
				</div>
			)}
		</div>
	);
}
