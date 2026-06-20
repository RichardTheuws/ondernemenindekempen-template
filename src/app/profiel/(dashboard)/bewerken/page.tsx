import { db } from "@/lib/db";
import {
	associations,
	businessCategories,
	businessTags,
	businesses,
	categories,
	claims,
	gemeenten,
	tags,
} from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ENTITY_FIELDS } from "./entity-fields";
import { ProfileEditForm } from "./profile-edit-form";
import { WelcomeBanner } from "./welcome-banner";

export const metadata: Metadata = {
	title: "Profiel bewerken",
};

const entityTypeLabels: Record<string, string> = {
	business: "Bedrijf",
	association: "Vereniging",
	gemeente: "Gemeente",
};

function extractValues(
	entity: Record<string, unknown>,
	fieldDefs: (typeof ENTITY_FIELDS)[string],
): Record<string, string> {
	const values: Record<string, string> = {};
	for (const f of fieldDefs) {
		if (f.type === "urls") {
			const arr = entity[f.name] as string[] | null;
			values[f.name] = arr && arr.length > 0 ? arr.join("\n") : "";
		} else {
			values[f.name] = (entity[f.name] as string | null) ?? "";
		}
	}
	return values;
}

export default async function ProfielBewerkenPage({
	searchParams,
}: {
	searchParams: Promise<{ welcome?: string }>;
}) {
	const params = await searchParams;
	const showWelcome = params.welcome === "1";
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
				<h1 className="text-2xl font-bold text-gray-900">Profiel bewerken</h1>
				<div className="mt-6 rounded-lg border border-gray-200 bg-white px-6 py-12 text-center">
					<svg
						aria-hidden="true"
						className="mx-auto h-12 w-12 text-gray-300"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1}
						stroke="currentColor"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
						/>
					</svg>
					<h2 className="mt-4 text-sm font-semibold text-gray-900">Geen profielen in beheer</h2>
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

	// Group claim entityIds by type for batch fetching
	const businessIds = approvedClaims
		.filter((c) => c.entityType === "business")
		.map((c) => c.entityId);
	const associationIds = approvedClaims
		.filter((c) => c.entityType === "association")
		.map((c) => c.entityId);
	const gemeenteIds = approvedClaims
		.filter((c) => c.entityType === "gemeente")
		.map((c) => c.entityId);

	// Batch fetch: max 3 queries instead of N
	const businessMap = new Map(
		businessIds.length > 0
			? db
					.select()
					.from(businesses)
					.where(inArray(businesses.id, businessIds))
					.all()
					.map((b) => [b.id, b] as const)
			: [],
	);
	const associationMap = new Map(
		associationIds.length > 0
			? db
					.select()
					.from(associations)
					.where(inArray(associations.id, associationIds))
					.all()
					.map((a) => [a.id, a] as const)
			: [],
	);
	const gemeenteMap = new Map(
		gemeenteIds.length > 0
			? db
					.select()
					.from(gemeenten)
					.where(inArray(gemeenten.id, gemeenteIds))
					.all()
					.map((g) => [g.id, g] as const)
			: [],
	);

	// Map claims to entities using lookup Maps
	const entities = approvedClaims
		.map((claim) => {
			if (claim.entityType === "business") {
				const b = businessMap.get(claim.entityId);
				if (!b) return null;
				return {
					entityType: "business" as const,
					entityId: b.id,
					name: b.name,
					values: extractValues(b as unknown as Record<string, unknown>, ENTITY_FIELDS.business),
				};
			}
			if (claim.entityType === "association") {
				const a = associationMap.get(claim.entityId);
				if (!a) return null;
				return {
					entityType: "association" as const,
					entityId: a.id,
					name: a.name,
					values: extractValues(a as unknown as Record<string, unknown>, ENTITY_FIELDS.association),
				};
			}
			if (claim.entityType === "gemeente") {
				const g = gemeenteMap.get(claim.entityId);
				if (!g) return null;
				return {
					entityType: "gemeente" as const,
					entityId: g.id,
					name: g.name,
					values: extractValues(g as unknown as Record<string, unknown>, ENTITY_FIELDS.gemeente),
				};
			}
			return null;
		})
		.filter(Boolean) as Array<{
		entityType: "business" | "association" | "gemeente";
		entityId: number;
		name: string;
		values: Record<string, string>;
	}>;

	if (entities.length === 0) {
		redirect("/profiel-claimen");
	}

	// Fetch all categories for picker (businesses only)
	const allCategories = db
		.select({
			id: categories.id,
			name: categories.name,
			parentId: categories.parentId,
		})
		.from(categories)
		.orderBy(categories.sortOrder, categories.name)
		.all();

	// Fetch current category IDs per business
	const businessCategoryMap: Record<number, number[]> = {};
	for (const bId of businessIds) {
		const rows = db
			.select({ categoryId: businessCategories.categoryId })
			.from(businessCategories)
			.where(eq(businessCategories.businessId, bId))
			.all();
		businessCategoryMap[bId] = rows.map((r) => r.categoryId);
	}

	// Fetch current tag names per business
	const businessTagMap: Record<number, string[]> = {};
	for (const bId of businessIds) {
		const rows = db
			.select({ name: tags.name })
			.from(businessTags)
			.innerJoin(tags, eq(businessTags.tagId, tags.id))
			.where(eq(businessTags.businessId, bId))
			.all();
		businessTagMap[bId] = rows.map((r) => r.name);
	}

	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			{showWelcome && <WelcomeBanner />}
			<h1 className="text-2xl font-bold text-gray-900">Profiel bewerken</h1>
			<p className="mt-1 text-sm text-gray-500">Wijzig de gegevens van je profiel.</p>
			<div className="mt-8">
				<ProfileEditForm
					entities={entities}
					fieldConfig={ENTITY_FIELDS}
					entityTypeLabels={entityTypeLabels}
					allCategories={allCategories}
					businessCategoryMap={businessCategoryMap}
					businessTagMap={businessTagMap}
				/>
			</div>
		</div>
	);
}
