import { db } from "@/lib/db";
import { associations, businesses, claims, gemeenten } from "@/lib/db/schema";
import { getGemeenten } from "@/lib/gemeenten";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EvenementForm } from "./evenement-form";

export const metadata: Metadata = {
	title: "Evenement aanmaken",
};

export default async function NieuwEvenementPage() {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const approvedClaims = db
		.select()
		.from(claims)
		.where(and(eq(claims.claimantId, session.id), eq(claims.status, "approved")))
		.all();

	if (approvedClaims.length === 0) {
		return (
			<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
				<h1 className="text-2xl font-bold text-gray-900">Evenement aanmaken</h1>
				<div className="mt-6 rounded-lg border border-gray-200 bg-white px-6 py-12 text-center">
					<h2 className="text-sm font-semibold text-gray-900">Geen profielen in beheer</h2>
					<p className="mt-1 text-sm text-gray-500">
						Je hebt nog geen goedgekeurde profielen. Neem eerst je profiel in beheer.
					</p>
					<a
						href="/profiel-claimen"
						className="mt-4 inline-block rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Profiel in beheer nemen
					</a>
				</div>
			</div>
		);
	}

	const entities = approvedClaims
		.map((claim) => {
			if (claim.entityType === "business") {
				const b = db
					.select({ id: businesses.id, name: businesses.name })
					.from(businesses)
					.where(eq(businesses.id, claim.entityId))
					.get();
				if (!b) return null;
				return { entityType: "business" as const, entityId: b.id, name: b.name };
			}
			if (claim.entityType === "association") {
				const a = db
					.select({ id: associations.id, name: associations.name })
					.from(associations)
					.where(eq(associations.id, claim.entityId))
					.get();
				if (!a) return null;
				return { entityType: "association" as const, entityId: a.id, name: a.name };
			}
			if (claim.entityType === "gemeente") {
				const g = db
					.select({ id: gemeenten.id, name: gemeenten.name })
					.from(gemeenten)
					.where(eq(gemeenten.id, claim.entityId))
					.get();
				if (!g) return null;
				return { entityType: "gemeente" as const, entityId: g.id, name: g.name };
			}
			return null;
		})
		.filter(Boolean) as Array<{
		entityType: "business" | "association" | "gemeente";
		entityId: number;
		name: string;
	}>;

	if (entities.length === 0) redirect("/profiel-claimen");

	const gemeentenList = getGemeenten().map((g) => ({
		slug: g.slug,
		name: g.name,
	}));

	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-2xl font-bold text-gray-900">Evenement aanmaken</h1>
			<p className="mt-1 text-sm text-gray-500">
				Maak een nieuw evenement aan voor je bedrijf of organisatie.
			</p>
			<div className="mt-8">
				<EvenementForm entities={entities} gemeenten={gemeentenList} />
			</div>
		</div>
	);
}
