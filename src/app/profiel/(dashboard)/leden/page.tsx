import { db } from "@/lib/db";
import { associations, claims } from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { getAssociationMembers } from "@/lib/verenigingen/queries";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { confirmMembership, rejectMembership } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Leden beheren | Mijn Profiel",
	robots: { index: false, follow: false },
};

const FEEDBACK: Record<string, { ok: boolean; text: string }> = {
	bevestigd: { ok: true, text: "Lid bevestigd." },
	afgewezen: { ok: true, text: "Lid afgewezen." },
	ongeldig: { ok: false, text: "Ongeldige aanvraag." },
	geenrecht: { ok: false, text: "Je hebt geen beheerrecht over deze vereniging." },
};

export default async function LedenPage({
	searchParams,
}: {
	searchParams: Promise<{ ok?: string; fout?: string }>;
}) {
	const user = await validateProfileSession();
	if (!user) redirect("/profiel/login");

	const { ok, fout } = await searchParams;
	const feedback = ok ? FEEDBACK[ok] : fout ? FEEDBACK[fout] : null;

	// Goedgekeurde vereniging-claims van deze gebruiker.
	const associationClaims = db
		.select({ id: associations.id, name: associations.name, slug: associations.slug })
		.from(claims)
		.innerJoin(associations, eq(claims.entityId, associations.id))
		.where(
			and(
				eq(claims.claimantId, user.id),
				eq(claims.entityType, "association"),
				eq(claims.status, "approved"),
			),
		)
		.all();

	return (
		<div>
			<h1 className="text-2xl font-bold text-gray-900">Leden beheren</h1>
			<p className="mt-1 text-sm text-gray-500">
				Bedrijven die hebben aangegeven lid te zijn van jouw vereniging. Bevestig ze, of wijs af wie
				geen lid is.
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

			{associationClaims.length === 0 ? (
				<div className="mt-6 rounded-xl bg-white p-6 text-center shadow-sm">
					<p className="text-sm text-gray-600">
						Je hebt geen vereniging in beheer. Neem eerst je verenigingsprofiel in beheer om leden
						te kunnen bevestigen.
					</p>
					<Link
						href="/profiel-claimen/zoeken"
						className="mt-4 inline-block rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0a6aa8]"
					>
						Vereniging in beheer nemen
					</Link>
				</div>
			) : (
				<div className="mt-6 space-y-6">
					{associationClaims.map((assoc) => {
						const members = getAssociationMembers(assoc.id);
						const pending = members.filter((m) => m.status === "self_declared");
						const confirmed = members.filter((m) => m.status === "confirmed");

						return (
							<section key={assoc.id} className="rounded-xl bg-white p-5 shadow-sm">
								<div className="flex items-center justify-between gap-3">
									<h2 className="text-lg font-semibold text-gray-900">{assoc.name}</h2>
									<Link
										href={`/ondernemersverenigingen/${assoc.slug}`}
										className="shrink-0 text-sm text-[#0C7ABF] hover:underline"
									>
										Bekijk pagina &rarr;
									</Link>
								</div>

								{/* Te bevestigen */}
								<h3 className="mt-4 text-sm font-semibold text-gray-700">
									Te bevestigen ({pending.length})
								</h3>
								{pending.length === 0 ? (
									<p className="mt-1 text-sm text-gray-500">Geen nieuwe aanmeldingen.</p>
								) : (
									<ul className="mt-2 space-y-2">
										{pending.map((m) => (
											<li
												key={m.businessId}
												className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2"
											>
												<Link
													href={`/bedrijvengids/${m.businessSlug}`}
													className="min-w-0 truncate text-sm font-medium text-gray-900 hover:text-[#0A6BA8]"
												>
													{m.businessName}
												</Link>
												<div className="flex shrink-0 gap-2">
													<form action={confirmMembership}>
														<input type="hidden" name="associationId" value={assoc.id} />
														<input type="hidden" name="businessId" value={m.businessId} />
														<button
															type="submit"
															className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700"
														>
															Bevestigen
														</button>
													</form>
													<form action={rejectMembership}>
														<input type="hidden" name="associationId" value={assoc.id} />
														<input type="hidden" name="businessId" value={m.businessId} />
														<button
															type="submit"
															className="rounded-md px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
														>
															Afwijzen
														</button>
													</form>
												</div>
											</li>
										))}
									</ul>
								)}

								{/* Bevestigde leden */}
								<h3 className="mt-5 text-sm font-semibold text-gray-700">
									Bevestigde leden ({confirmed.length})
								</h3>
								{confirmed.length === 0 ? (
									<p className="mt-1 text-sm text-gray-500">Nog geen bevestigde leden.</p>
								) : (
									<ul className="mt-2 space-y-2">
										{confirmed.map((m) => (
											<li
												key={m.businessId}
												className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2"
											>
												<Link
													href={`/bedrijvengids/${m.businessSlug}`}
													className="min-w-0 truncate text-sm font-medium text-gray-900 hover:text-[#0A6BA8]"
												>
													{m.businessName}
												</Link>
												<form action={rejectMembership}>
													<input type="hidden" name="associationId" value={assoc.id} />
													<input type="hidden" name="businessId" value={m.businessId} />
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
								)}
							</section>
						);
					})}
				</div>
			)}
		</div>
	);
}
