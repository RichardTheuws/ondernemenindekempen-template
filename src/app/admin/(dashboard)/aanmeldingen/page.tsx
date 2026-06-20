import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { ApproveButton, RejectButton } from "./action-buttons";

export default async function AanmeldingenPage() {
	const pendingBusinesses = db
		.select()
		.from(businesses)
		.where(eq(businesses.status, "pending"))
		.orderBy(desc(businesses.createdAt))
		.all();

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Aanmeldingen</h1>
				<span className="text-sm text-gray-500">{pendingBusinesses.length} in afwachting</span>
			</div>

			{pendingBusinesses.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen openstaande aanmeldingen</p>
				</div>
			) : (
				<div className="space-y-4">
					{pendingBusinesses.map((b) => (
						<div key={b.id} className="rounded-lg border border-gray-200 bg-white p-6">
							<div className="flex items-start justify-between">
								<div className="space-y-2">
									<h2 className="text-lg font-semibold text-gray-900">{b.name}</h2>
									<div className="grid gap-x-8 gap-y-1 text-sm text-gray-600 sm:grid-cols-2">
										{b.contactPerson && (
											<p>
												<span className="font-medium">Contact:</span> {b.contactPerson}
											</p>
										)}
										{b.email && (
											<p>
												<span className="font-medium">E-mail:</span> {b.email}
											</p>
										)}
										{b.phone && (
											<p>
												<span className="font-medium">Telefoon:</span> {b.phone}
											</p>
										)}
										{b.kvk && (
											<p>
												<span className="font-medium">KvK:</span> {b.kvk}
											</p>
										)}
										{b.street && (
											<p>
												<span className="font-medium">Adres:</span> {b.street}
												{b.postalCode ? `, ${b.postalCode}` : ""} {b.city ?? ""}
											</p>
										)}
										{b.website && (
											<p>
												<span className="font-medium">Website:</span> {b.website}
											</p>
										)}
									</div>
									{b.shortDescription && (
										<p className="text-sm text-gray-700">{b.shortDescription}</p>
									)}
									{b.longDescription && (
										<details className="mt-2">
											<summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
												Volledige beschrijving
											</summary>
											<p className="mt-2 text-sm text-gray-600">{b.longDescription}</p>
										</details>
									)}
								</div>
								<div className="ml-4 flex shrink-0 gap-2">
									<ApproveButton id={b.id} />
									<RejectButton id={b.id} />
								</div>
							</div>
							<p className="mt-3 text-xs text-gray-400">
								Aangemeld op{" "}
								{b.createdAt
									? new Date(b.createdAt).toLocaleDateString("nl-NL", {
											day: "numeric",
											month: "long",
											year: "numeric",
										})
									: "onbekend"}
							</p>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
