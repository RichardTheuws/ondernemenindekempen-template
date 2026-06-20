import { db } from "@/lib/db";
import { associations, businesses, claims, gemeenten } from "@/lib/db/schema";
import { getEntityNames } from "@/lib/entity-utils";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
	title: "Dashboard | Mijn Profiel",
	robots: { index: false, follow: false },
};

function getEntitySlug(entityType: string, entityId: number): string {
	if (entityType === "business") {
		const b = db
			.select({ slug: businesses.slug })
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get();
		return b ? `/bedrijvengids/${b.slug}` : "#";
	}
	if (entityType === "association") {
		const a = db
			.select({ slug: associations.slug })
			.from(associations)
			.where(eq(associations.id, entityId))
			.get();
		return a ? `/ondernemersverenigingen/${a.slug}` : "#";
	}
	if (entityType === "gemeente") {
		const g = db
			.select({ slug: gemeenten.slug })
			.from(gemeenten)
			.where(eq(gemeenten.id, entityId))
			.get();
		return g ? `/de-kempen/${g.slug}` : "#";
	}
	return "#";
}

const entityTypeLabels: Record<string, string> = {
	business: "Bedrijf",
	association: "Vereniging",
	gemeente: "Gemeente",
};

const statusLabels: Record<string, string> = {
	pending: "In behandeling",
	verification_sent: "Verificatie verstuurd",
	verified: "Geverifieerd",
	approved: "Goedgekeurd",
	rejected: "Afgewezen",
	revoked: "Ingetrokken",
};

export default async function ProfileDashboardPage({
	searchParams,
}: {
	searchParams: Promise<{ claim?: string }>;
}) {
	const user = await validateProfileSession();
	if (!user) redirect("/profiel/login");

	const { claim: claimStatus } = await searchParams;

	const approvedClaims = db
		.select()
		.from(claims)
		.where(and(eq(claims.claimantId, user.id), eq(claims.status, "approved")))
		.all();

	const pendingClaims = db
		.select()
		.from(claims)
		.where(and(eq(claims.claimantId, user.id), eq(claims.status, "pending")))
		.all();

	const otherClaims = db
		.select()
		.from(claims)
		.where(and(eq(claims.claimantId, user.id)))
		.all()
		.filter((c) => c.status !== "approved" && c.status !== "pending");

	// Batch lookup all entity names (avoids N+1 queries)
	const allUserClaims = [...approvedClaims, ...pendingClaims, ...otherClaims];
	const entityNameMap = getEntityNames(
		allUserClaims.map((c) => ({ entityType: c.entityType, entityId: c.entityId })),
	);

	return (
		<div>
			{claimStatus === "ingediend" && (
				<div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
					<div className="flex items-start gap-3">
						<svg
							className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
							viewBox="0 0 20 20"
							fill="currentColor"
							aria-hidden="true"
						>
							<path
								fillRule="evenodd"
								d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
								clipRule="evenodd"
							/>
						</svg>
						<div>
							<p className="font-medium text-emerald-800">Je claim is ingediend!</p>
							<p className="mt-1 text-sm text-emerald-700">
								We controleren je aanvraag zo snel mogelijk. Na goedkeuring kun je direct je profiel
								bewerken, foto&apos;s toevoegen en nieuws plaatsen.
							</p>
							<p className="mt-2 text-sm text-emerald-700">
								Lees alvast onze{" "}
								<Link
									href="/kennisbank/profiel-claimen-en-verrijken-tutorial"
									className="font-medium underline underline-offset-4"
								>
									stapsgewijze handleiding
								</Link>{" "}
								voor tips om je profiel zo sterk mogelijk te maken.
							</p>
						</div>
					</div>
				</div>
			)}

			<h1 className="text-2xl font-bold text-gray-900">Welkom, {user.name}</h1>
			<p className="mt-1 text-sm text-gray-500">
				Beheer hier je profielen op Ondernemen in de Kempen.
			</p>

			{/* Approved claims — modern card style */}
			<section className="mt-6">
				<h2 className="text-lg font-semibold text-gray-900">Je profielen</h2>
				{approvedClaims.length === 0 ? (
					<div className="mt-4 rounded-xl bg-white p-6 text-center shadow-sm">
						<svg
							aria-hidden="true"
							className="mx-auto h-10 w-10 text-gray-300"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3.75h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008zm0 3h.008v.008h-.008v-.008z"
							/>
						</svg>
						<p className="mt-3 text-sm text-gray-600">Je hebt nog geen profielen in beheer.</p>
						<Link
							href="/profiel-claimen/zoeken"
							className="mt-4 inline-block rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0a6aa8]"
						>
							Profiel in beheer nemen
						</Link>
					</div>
				) : (
					<div className="mt-4 space-y-4">
						{approvedClaims.map((claim) => {
							const name = entityNameMap.get(`${claim.entityType}:${claim.entityId}`) ?? "Onbekend";
							const href = getEntitySlug(claim.entityType, claim.entityId);
							return (
								<div key={claim.id} className="rounded-xl bg-white p-5 shadow-sm">
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<h3 className="truncate text-lg font-semibold text-gray-900">{name}</h3>
											<span className="mt-1 inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
												{entityTypeLabels[claim.entityType] ?? claim.entityType}
											</span>
										</div>
										<Link href={href} className="shrink-0 text-sm text-[#0C7ABF] hover:underline">
											Bekijk profiel &rarr;
										</Link>
									</div>
									<div className="mt-4 flex flex-col gap-2 sm:flex-row">
										<Link
											href="/profiel/bewerken"
											className="flex items-center justify-center gap-2 rounded-lg bg-[#0C7ABF] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0a6aa8]"
										>
											<svg
												className="h-4 w-4"
												viewBox="0 0 20 20"
												fill="currentColor"
												aria-hidden="true"
											>
												<path d="M2.695 14.763l-1.262 3.154a.5.5 0 00.65.65l3.155-1.262a4 4 0 001.343-.885L17.5 5.5a2.121 2.121 0 00-3-3L3.58 13.42a4 4 0 00-.885 1.343z" />
											</svg>
											Profiel bewerken
										</Link>
										<Link
											href="/profiel/nieuws/nieuw"
											className="flex items-center justify-center gap-2 rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-200"
										>
											<svg
												className="h-4 w-4"
												viewBox="0 0 20 20"
												fill="currentColor"
												aria-hidden="true"
											>
												<path
													fillRule="evenodd"
													d="M2 3.5A1.5 1.5 0 013.5 2h9A1.5 1.5 0 0114 3.5v11.75A2.75 2.75 0 0016.75 18h-12A2.75 2.75 0 012 15.25V3.5zm3.75 7a.75.75 0 000 1.5h4.5a.75.75 0 000-1.5h-4.5zm0 3a.75.75 0 000 1.5h4.5a.75.75 0 000-1.5h-4.5zM5 5.75A.75.75 0 015.75 5h4.5a.75.75 0 01.75.75v2.5a.75.75 0 01-.75.75h-4.5A.75.75 0 015 8.25v-2.5z"
													clipRule="evenodd"
												/>
												<path d="M16.5 6.5h-1v8.75a1.25 1.25 0 102.5 0V8a1.5 1.5 0 00-1.5-1.5z" />
											</svg>
											Nieuws plaatsen
										</Link>
										<Link
											href="/profiel/evenementen/nieuw"
											className="flex items-center justify-center gap-2 rounded-lg bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-200"
										>
											<svg
												className="h-4 w-4"
												viewBox="0 0 20 20"
												fill="currentColor"
												aria-hidden="true"
											>
												<path
													fillRule="evenodd"
													d="M5.75 2a.75.75 0 01.75.75V4h7V2.75a.75.75 0 011.5 0V4h.25A2.75 2.75 0 0118 6.75v8.5A2.75 2.75 0 0115.25 18H4.75A2.75 2.75 0 012 15.25v-8.5A2.75 2.75 0 014.75 4H5V2.75A.75.75 0 015.75 2zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75z"
													clipRule="evenodd"
												/>
											</svg>
											Evenement aanmaken
										</Link>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</section>

			{/* Pending claims — amber banner style */}
			{pendingClaims.length > 0 && (
				<section className="mt-6">
					<h2 className="text-lg font-semibold text-gray-900">Claims in behandeling</h2>
					<div className="mt-3 space-y-3">
						{pendingClaims.map((claim) => {
							const name = entityNameMap.get(`${claim.entityType}:${claim.entityId}`) ?? "Onbekend";
							return (
								<div
									key={claim.id}
									className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3"
								>
									<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100">
										<svg
											className="h-4 w-4 text-amber-600"
											viewBox="0 0 20 20"
											fill="currentColor"
											aria-hidden="true"
										>
											<path
												fillRule="evenodd"
												d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
												clipRule="evenodd"
											/>
										</svg>
									</div>
									<div className="min-w-0 flex-1">
										<p className="truncate font-medium text-gray-900">{name}</p>
										<p className="text-xs text-amber-700">
											{entityTypeLabels[claim.entityType] ?? claim.entityType} &middot;{" "}
											{statusLabels[claim.status]}
										</p>
									</div>
								</div>
							);
						})}
					</div>
				</section>
			)}

			{/* Other claims */}
			{otherClaims.length > 0 && (
				<section className="mt-6">
					<h2 className="text-lg font-semibold text-gray-900">Eerdere claims</h2>
					<div className="mt-3 space-y-3">
						{otherClaims.map((claim) => {
							const name = entityNameMap.get(`${claim.entityType}:${claim.entityId}`) ?? "Onbekend";
							return (
								<div
									key={claim.id}
									className="flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-sm"
								>
									<div className="flex items-center gap-2">
										<span className="text-gray-500">{name}</span>
										<span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600">
											{entityTypeLabels[claim.entityType] ?? claim.entityType}
										</span>
									</div>
									<span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-500">
										{statusLabels[claim.status] ?? claim.status}
									</span>
								</div>
							);
						})}
					</div>
				</section>
			)}

			{/* Quick actions — card-style links */}
			<section className="mt-8 space-y-3">
				<Link
					href="/profiel/lidmaatschappen"
					className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50"
				>
					<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#0C7ABF]">
						<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
						</svg>
					</div>
					<div>
						<p className="font-medium text-gray-900">Lidmaatschappen beheren</p>
						<p className="text-sm text-gray-500">
							Geef aan van welke ondernemersverenigingen je bedrijf lid is
						</p>
					</div>
				</Link>
				{approvedClaims.some((c) => c.entityType === "association") && (
					<Link
						href="/profiel/leden"
						className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50"
					>
						<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#0C7ABF]">
							<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
								<path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
							</svg>
						</div>
						<div>
							<p className="font-medium text-gray-900">Leden beheren</p>
							<p className="text-sm text-gray-500">
								Bevestig welke bedrijven lid zijn van jouw vereniging
							</p>
						</div>
					</Link>
				)}
				<Link
					href="/profiel-claimen/zoeken"
					className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50"
				>
					<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#0C7ABF]">
						<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
						</svg>
					</div>
					<div>
						<p className="font-medium text-gray-900">Nieuw profiel in beheer nemen</p>
						<p className="text-sm text-gray-500">Neem een ander bedrijf of vereniging in beheer</p>
					</div>
				</Link>
				<Link
					href="/"
					className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 transition-colors hover:bg-gray-50"
				>
					<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#0C7ABF]">
						<svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
							<path
								fillRule="evenodd"
								d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3a1 1 0 00-1-1H9a1 1 0 00-1 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z"
								clipRule="evenodd"
							/>
						</svg>
					</div>
					<div>
						<p className="font-medium text-gray-900">Naar de bedrijvengids</p>
						<p className="text-sm text-gray-500">Bekijk alle bedrijven in de Kempen</p>
					</div>
				</Link>
			</section>
		</div>
	);
}
