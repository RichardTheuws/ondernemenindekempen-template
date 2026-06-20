import { db } from "@/lib/db";
import { claims, profileUsers } from "@/lib/db/schema";
import { getEntityNames } from "@/lib/entity-utils";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ApproveClaimButton, RejectClaimButton, RevokeClaimButton } from "./claim-buttons";

type StatusFilter = "alle" | "pending" | "approved" | "rejected" | "revoked";

function getClaimantInfo(claimantId: number): { name: string; phone: string } {
	try {
		const u = db
			.select({ name: profileUsers.name, phone: profileUsers.phone })
			.from(profileUsers)
			.where(eq(profileUsers.id, claimantId))
			.get();
		if (u) return { name: u.name, phone: u.phone };
	} catch {
		// Table might not exist
	}
	return { name: `Gebruiker #${claimantId}`, phone: "-" };
}

const entityTypeLabels: Record<string, string> = {
	business: "Bedrijf",
	association: "Vereniging",
	gemeente: "Gemeente",
};

const statusLabels: Record<string, string> = {
	pending: "In afwachting",
	verification_sent: "Verificatie verstuurd",
	verified: "Geverifieerd",
	approved: "Goedgekeurd",
	rejected: "Afgewezen",
	revoked: "Ingetrokken",
};

export default async function ClaimsPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string }>;
}) {
	const params = await searchParams;
	const statusFilter = (params.status ?? "alle") as StatusFilter;

	let allClaims: (typeof claims.$inferSelect)[];
	if (statusFilter === "alle") {
		allClaims = db.select().from(claims).orderBy(desc(claims.requestedAt)).all();
	} else {
		allClaims = db
			.select()
			.from(claims)
			.where(eq(claims.status, statusFilter))
			.orderBy(desc(claims.requestedAt))
			.all();
	}

	// Batch lookup all entity names (avoids N+1 queries)
	const entityNameMap = getEntityNames(
		allClaims.map((c) => ({ entityType: c.entityType, entityId: c.entityId })),
	);

	const filters: { value: StatusFilter; label: string }[] = [
		{ value: "alle", label: "Alle" },
		{ value: "pending", label: "In afwachting" },
		{ value: "approved", label: "Goedgekeurd" },
		{ value: "rejected", label: "Afgewezen" },
		{ value: "revoked", label: "Ingetrokken" },
	];

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Claims</h1>
				<span className="text-sm text-gray-500">{allClaims.length} resultaten</span>
			</div>

			{/* Filter tabs */}
			<div className="flex gap-2">
				{filters.map((f) => (
					<Link
						key={f.value}
						href={f.value === "alle" ? "/admin/claims" : `/admin/claims?status=${f.value}`}
						className={`rounded-md px-3 py-1.5 text-sm font-medium ${
							statusFilter === f.value
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						{f.label}
					</Link>
				))}
			</div>

			{allClaims.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen claims gevonden</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
					<table className="min-w-full divide-y divide-gray-200">
						<thead className="bg-gray-50">
							<tr>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Entity naam
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Type
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Claimant
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Telefoon
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Status
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Datum
								</th>
								<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
									Acties
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-gray-200">
							{allClaims.map((claim) => {
								const entityName =
									entityNameMap.get(`${claim.entityType}:${claim.entityId}`) ??
									`${claim.entityType} #${claim.entityId}`;
								const claimant = getClaimantInfo(claim.claimantId);

								return (
									<tr key={claim.id}>
										<td className="px-4 py-3 text-sm font-medium text-gray-900">{entityName}</td>
										<td className="px-4 py-3 text-sm text-gray-500">
											{entityTypeLabels[claim.entityType] ?? claim.entityType}
										</td>
										<td className="px-4 py-3 text-sm text-gray-500">{claimant.name}</td>
										<td className="px-4 py-3 text-sm text-gray-500">{claimant.phone}</td>
										<td className="px-4 py-3">
											<span
												className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
													claim.status === "approved"
														? "bg-gray-100 text-gray-800"
														: claim.status === "pending"
															? "bg-yellow-100 text-yellow-800"
															: claim.status === "rejected"
																? "bg-red-100 text-red-800"
																: "bg-gray-100 text-gray-600"
												}`}
											>
												{statusLabels[claim.status] ?? claim.status}
											</span>
										</td>
										<td className="px-4 py-3 text-sm text-gray-500">
											{claim.requestedAt
												? new Date(claim.requestedAt).toLocaleDateString("nl-NL")
												: "-"}
										</td>
										<td className="px-4 py-3">
											<div className="flex gap-2">
												{claim.status === "pending" && (
													<>
														<ApproveClaimButton id={claim.id} />
														<RejectClaimButton id={claim.id} />
													</>
												)}
												{claim.status === "approved" && <RevokeClaimButton id={claim.id} />}
											</div>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
