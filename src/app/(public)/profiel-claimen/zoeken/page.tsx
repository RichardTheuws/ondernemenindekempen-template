import { db } from "@/lib/db";
import { associations, businesses, claims, gemeenten } from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq, like, or } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ClaimButton } from "./claim-button";

export const metadata: Metadata = {
	title: "Zoek je profiel",
	description: "Zoek je bedrijf, vereniging of gemeente om je profiel in beheer te nemen.",
	robots: { index: false, follow: false },
};

interface SearchResult {
	id: number;
	name: string;
	type: "business" | "association" | "gemeente";
	typeLabel: string;
	location: string;
	isClaimed: boolean;
}

export default async function ZoekenPage({
	searchParams,
}: {
	searchParams: Promise<{ q?: string; registered?: string; bedrijf?: string; vereniging?: string }>;
}) {
	const params = await searchParams;
	const user = await validateProfileSession();
	if (!user) {
		const loginUrl = params.bedrijf
			? `/profiel/login?bedrijf=${encodeURIComponent(params.bedrijf)}`
			: params.vereniging
				? `/profiel/login?vereniging=${encodeURIComponent(params.vereniging)}`
				: "/profiel/login";
		redirect(loginUrl);
	}

	const { q, registered, bedrijf, vereniging } = params;
	const justRegistered = registered === "1";
	const results: SearchResult[] = [];

	// Auto-resolve business name from slug for pre-filled search
	let resolvedName = "";
	if (bedrijf && !q) {
		const found = db
			.select({ name: businesses.name })
			.from(businesses)
			.where(eq(businesses.slug, bedrijf))
			.get();
		if (found) resolvedName = found.name;
	}
	if (vereniging && !q && !resolvedName) {
		const found = db
			.select({ name: associations.name })
			.from(associations)
			.where(eq(associations.slug, vereniging))
			.get();
		if (found) resolvedName = found.name;
	}

	const query = q?.trim() || resolvedName;

	if (query.length >= 2) {
		const pattern = `%${query}%`;

		// Get all approved/pending claims to mark entities
		const activeClaims = db
			.select({ entityType: claims.entityType, entityId: claims.entityId })
			.from(claims)
			.where(or(eq(claims.status, "approved"), eq(claims.status, "pending")))
			.all();

		const claimedSet = new Set(activeClaims.map((c) => `${c.entityType}-${c.entityId}`));

		// Search businesses
		const matchedBusinesses = db
			.select({ id: businesses.id, name: businesses.name, city: businesses.city })
			.from(businesses)
			.where(and(eq(businesses.status, "active"), like(businesses.name, pattern)))
			.limit(20)
			.all();

		for (const b of matchedBusinesses) {
			results.push({
				id: b.id,
				name: b.name,
				type: "business",
				typeLabel: "Bedrijf",
				location: b.city ?? "",
				isClaimed: claimedSet.has(`business-${b.id}`),
			});
		}

		// Search associations
		const matchedAssociations = db
			.select({
				id: associations.id,
				name: associations.name,
				location: associations.location,
			})
			.from(associations)
			.where(and(eq(associations.status, "active"), like(associations.name, pattern)))
			.limit(10)
			.all();

		for (const a of matchedAssociations) {
			results.push({
				id: a.id,
				name: a.name,
				type: "association",
				typeLabel: "Vereniging",
				location: a.location,
				isClaimed: claimedSet.has(`association-${a.id}`),
			});
		}

		// Search gemeenten
		const matchedGemeenten = db
			.select({
				id: gemeenten.id,
				name: gemeenten.name,
				province: gemeenten.province,
			})
			.from(gemeenten)
			.where(and(eq(gemeenten.status, "active"), like(gemeenten.name, pattern)))
			.limit(10)
			.all();

		for (const g of matchedGemeenten) {
			results.push({
				id: g.id,
				name: g.name,
				type: "gemeente",
				typeLabel: "Gemeente",
				location: g.province,
				isClaimed: claimedSet.has(`gemeente-${g.id}`),
			});
		}
	}

	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			{justRegistered && (
				<div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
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
							<p className="font-medium text-emerald-800">
								Welkom, {user.name}! Je account is aangemaakt.
							</p>
							<p className="mt-1 text-sm text-emerald-700">
								Zoek hieronder je bedrijf, vereniging of gemeente en dien een aanvraag in. Na
								goedkeuring kun je je profiel zelf beheren, verrijken met foto&apos;s en nieuws
								plaatsen.
							</p>
							<p className="mt-2 text-sm text-emerald-700">
								Tip: lees onze{" "}
								<a
									href="/kennisbank/profiel-claimen-en-verrijken-tutorial"
									className="font-medium underline underline-offset-4"
								>
									handleiding voor een sterk profiel
								</a>
								.
							</p>
						</div>
					</div>
				</div>
			)}

			<h1 className="text-2xl font-bold tracking-tight text-gray-900">Zoek je profiel</h1>
			<p className="mt-2 text-sm text-gray-600">
				Zoek op naam van je bedrijf, vereniging of gemeente.
			</p>

			{/* Search form */}
			<form method="GET" className="mt-6">
				{bedrijf && <input type="hidden" name="bedrijf" value={bedrijf} />}
				<div className="flex gap-2">
					<input
						name="q"
						type="text"
						defaultValue={query}
						placeholder="Zoek op naam..."
						className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
					<button
						type="submit"
						className="shrink-0 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Zoeken
					</button>
				</div>
			</form>

			{/* Results */}
			{query.length >= 2 && (
				<div className="mt-8">
					{results.length === 0 ? (
						<div className="rounded-lg border border-gray-200 bg-white p-6 text-center">
							<p className="text-sm text-gray-600">Geen resultaten gevonden voor "{query}".</p>
							<p className="mt-2 text-xs text-gray-400">
								Staat je bedrijf nog niet in de gids?{" "}
								<a
									href="/aanmelden"
									className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
								>
									Meld je aan
								</a>
								.
							</p>
						</div>
					) : (
						<div className="space-y-3">
							<p className="text-sm text-gray-500">
								{results.length} resultaat{results.length !== 1 ? "en" : ""} gevonden
							</p>
							{results.map((result) => (
								<div
									key={`${result.type}-${result.id}`}
									className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3"
								>
									<div>
										<div className="flex items-center gap-2">
											<span className="font-medium text-gray-900">{result.name}</span>
											<span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
												{result.typeLabel}
											</span>
										</div>
										{result.location && (
											<p className="mt-0.5 text-xs text-gray-500">{result.location}</p>
										)}
									</div>
									<div>
										{result.isClaimed ? (
											<span className="rounded bg-gray-100 px-3 py-1.5 text-xs text-gray-500">
												Reeds in beheer
											</span>
										) : (
											<ClaimButton entityType={result.type} entityId={result.id} />
										)}
									</div>
								</div>
							))}
						</div>
					)}
				</div>
			)}

			{query.length > 0 && query.length < 2 && (
				<p className="mt-6 text-sm text-gray-500">Voer minimaal 2 karakters in om te zoeken.</p>
			)}
		</div>
	);
}
