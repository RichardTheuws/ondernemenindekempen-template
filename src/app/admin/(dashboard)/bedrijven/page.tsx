import { db } from "@/lib/db";
import { businesses, gemeenten as gemeentenTable } from "@/lib/db/schema";
import { type SQL, and, count, desc, eq, inArray, like } from "drizzle-orm";
import Link from "next/link";
import { BusinessTable } from "./business-table";

const PAGE_SIZE = 25;

export default async function BedrijvenPage({
	searchParams,
}: {
	searchParams: Promise<{ status?: string; zoek?: string; pagina?: string; gemeente?: string }>;
}) {
	const params = await searchParams;
	const status = params.status ?? "active";
	const search = params.zoek ?? "";
	const page = Math.max(1, Number.parseInt(params.pagina ?? "1", 10));
	const gemeente = params.gemeente ?? "";
	const offset = (page - 1) * PAGE_SIZE;

	// Build WHERE conditions
	const conditions: SQL[] = [];

	if (status && status !== "alle") {
		conditions.push(eq(businesses.status, status as "active" | "pending" | "archived"));
	}
	if (search) {
		conditions.push(like(businesses.name, `%${search}%`));
	}

	// Gemeente filter: lookup dorpen and filter by city
	let gemeenteDorpen: string[] = [];
	if (gemeente) {
		const row = db
			.select({ dorpen: gemeentenTable.dorpen })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.slug, gemeente))
			.get();
		if (row?.dorpen) {
			gemeenteDorpen = row.dorpen as string[];
			conditions.push(inArray(businesses.city, gemeenteDorpen));
		}
	}

	const where = conditions.length > 0 ? and(...conditions) : undefined;

	const items = db
		.select()
		.from(businesses)
		.where(where)
		.orderBy(desc(businesses.updatedAt))
		.limit(PAGE_SIZE)
		.offset(offset)
		.all();

	const totalResult = db.select({ count: count() }).from(businesses).where(where).get();
	const total = totalResult?.count ?? 0;
	const totalPages = Math.ceil(total / PAGE_SIZE);

	// Get gemeenten for dropdown (only NL active ones)
	const gemeenteOptions = db
		.select({ slug: gemeentenTable.slug, name: gemeentenTable.name })
		.from(gemeentenTable)
		.where(and(eq(gemeentenTable.status, "active"), eq(gemeentenTable.country, "NL")))
		.all()
		.sort((a, b) => a.name.localeCompare(b.name));

	const statusOptions = [
		{ value: "active", label: "Actief" },
		{ value: "pending", label: "In afwachting" },
		{ value: "archived", label: "Gearchiveerd" },
		{ value: "alle", label: "Alle" },
	];

	// Build filter params for links (preserve active filters)
	function filterUrl(overrides: Record<string, string>) {
		const p: Record<string, string> = {};
		if (status && status !== "active") p.status = status;
		if (search) p.zoek = search;
		if (gemeente) p.gemeente = gemeente;
		Object.assign(p, overrides);
		// Remove empty values
		for (const k of Object.keys(p)) {
			if (!p[k]) delete p[k];
		}
		const qs = new URLSearchParams(p).toString();
		return `/admin/bedrijven${qs ? `?${qs}` : ""}`;
	}

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Bedrijven</h1>
				<Link
					href="/admin/bedrijven/nieuw"
					className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
				>
					Nieuw bedrijf
				</Link>
			</div>

			{/* Filters */}
			<div className="flex flex-wrap items-center gap-4">
				<div className="flex gap-1">
					{statusOptions.map((opt) => (
						<Link
							key={opt.value}
							href={filterUrl({ status: opt.value, pagina: "" })}
							className={`rounded-md px-3 py-1.5 text-sm ${
								status === opt.value
									? "bg-gray-900 text-white"
									: "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
							}`}
						>
							{opt.label}
						</Link>
					))}
				</div>

				{/* Gemeente filter */}
				<form action="/admin/bedrijven" method="GET" className="flex gap-2">
					<input type="hidden" name="status" value={status} />
					{search && <input type="hidden" name="zoek" value={search} />}
					<select
						name="gemeente"
						defaultValue={gemeente}
						className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					>
						<option value="">Alle gemeenten</option>
						{gemeenteOptions.map((g) => (
							<option key={g.slug} value={g.slug}>
								{g.name}
							</option>
						))}
					</select>
					<button
						type="submit"
						className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-800"
					>
						Filter
					</button>
				</form>

				<form className="flex gap-2" action="/admin/bedrijven" method="GET">
					<input type="hidden" name="status" value={status} />
					{gemeente && <input type="hidden" name="gemeente" value={gemeente} />}
					<input
						name="zoek"
						type="search"
						defaultValue={search}
						placeholder="Zoek op naam..."
						className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					/>
					<button
						type="submit"
						className="rounded-md bg-gray-900 px-3 py-1.5 text-sm text-white hover:bg-gray-800"
					>
						Zoeken
					</button>
				</form>

				<span className="text-sm text-gray-500">{total} resultaten</span>
			</div>

			{/* Table with bulk actions */}
			<BusinessTable
				items={items}
				filterTotal={total}
				currentFilters={{ status, search, gemeente }}
			/>

			{/* Pagination */}
			{totalPages > 1 && (
				<div className="flex items-center justify-between">
					<p className="text-sm text-gray-500">
						Pagina {page} van {totalPages}
					</p>
					<div className="flex gap-2">
						{page > 1 && (
							<Link
								href={filterUrl({ pagina: String(page - 1) })}
								className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
							>
								Vorige
							</Link>
						)}
						{page < totalPages && (
							<Link
								href={filterUrl({ pagina: String(page + 1) })}
								className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:bg-gray-50"
							>
								Volgende
							</Link>
						)}
					</div>
				</div>
			)}
		</div>
	);
}
