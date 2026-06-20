import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { PressContactActions } from "./press-contact-actions";

export const metadata: Metadata = {
	title: "Pers & Media — Admin",
};

type TypeFilter =
	| "alle"
	| "dagblad"
	| "weekblad"
	| "omroep"
	| "online"
	| "magazine"
	| "organisatie"
	| "gemeente";
type TierFilter = "alle" | "1" | "2" | "3";

interface ContactRow {
	id: number;
	organization: string;
	contact_name: string | null;
	type: string;
	email: string | null;
	phone: string | null;
	website: string | null;
	coverage_area: string | null;
	tier: number;
	notes: string | null;
	status: string;
	last_contacted_at: number | null;
	created_at: number;
}

const TYPE_LABELS: Record<string, string> = {
	dagblad: "Dagblad",
	weekblad: "Weekblad",
	omroep: "Omroep",
	online: "Online",
	magazine: "Magazine",
	organisatie: "Organisatie",
	gemeente: "Gemeente",
};

const TYPE_COLORS: Record<string, string> = {
	dagblad: "bg-blue-100 text-blue-800",
	weekblad: "bg-purple-100 text-purple-800",
	omroep: "bg-red-100 text-red-800",
	online: "bg-emerald-100 text-emerald-800",
	magazine: "bg-amber-100 text-amber-800",
	organisatie: "bg-gray-100 text-gray-700",
	gemeente: "bg-teal-100 text-teal-800",
};

const TIER_LABELS: Record<number, string> = {
	1: "Prioriteit 1",
	2: "Prioriteit 2",
	3: "Standaard",
};

const TIER_COLORS: Record<number, string> = {
	1: "bg-red-50 text-red-700 border-red-200",
	2: "bg-amber-50 text-amber-700 border-amber-200",
	3: "bg-gray-50 text-gray-600 border-gray-200",
};

export default async function PersPage({
	searchParams,
}: {
	searchParams: Promise<{ type?: string; tier?: string }>;
}) {
	const params = await searchParams;
	const typeFilter = (params.type ?? "alle") as TypeFilter;
	const tierFilter = (params.tier ?? "alle") as TierFilter;

	let query = "SELECT * FROM press_contacts WHERE status = 'active'";
	const queryParams: (string | number)[] = [];
	if (typeFilter !== "alle") {
		query += " AND type = ?";
		queryParams.push(typeFilter);
	}
	if (tierFilter !== "alle") {
		query += " AND tier = ?";
		queryParams.push(Number(tierFilter));
	}
	query += " ORDER BY tier ASC, organization ASC";

	const contacts = sqlite.prepare(query).all(...queryParams) as ContactRow[];

	const totalContacts = (
		sqlite.prepare("SELECT COUNT(*) as c FROM press_contacts WHERE status = 'active'").get() as {
			c: number;
		}
	).c;
	const totalReleases = (
		sqlite.prepare("SELECT COUNT(*) as c FROM press_releases").get() as { c: number }
	).c;
	const totalSent = (
		sqlite.prepare("SELECT COUNT(*) as c FROM press_sends WHERE status != 'pending'").get() as {
			c: number;
		}
	).c;
	const totalPublished = (
		sqlite.prepare("SELECT COUNT(*) as c FROM press_sends WHERE status = 'published'").get() as {
			c: number;
		}
	).c;

	const typeFilters: { value: TypeFilter; label: string }[] = [
		{ value: "alle", label: "Alle" },
		{ value: "dagblad", label: "Dagbladen" },
		{ value: "weekblad", label: "Weekbladen" },
		{ value: "omroep", label: "Omroepen" },
		{ value: "online", label: "Online" },
		{ value: "magazine", label: "Magazines" },
		{ value: "organisatie", label: "Organisaties" },
		{ value: "gemeente", label: "Gemeenten" },
	];

	function buildFilterUrl(type: string, tier: string) {
		const p = new URLSearchParams();
		if (type !== "alle") p.set("type", type);
		if (tier !== "alle") p.set("tier", tier);
		return `/admin/pers${p.toString() ? `?${p}` : ""}`;
	}

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<h1 className="text-2xl font-bold text-gray-900">Pers & Media</h1>
				<div className="flex items-center gap-3">
					<Link
						href="/admin/pers/releases"
						className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Persberichten
					</Link>
					<Link
						href="/admin/pers/releases/nieuw"
						className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
					>
						Nieuw persbericht
					</Link>
				</div>
			</div>

			{/* Stats */}
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalContacts}</p>
					<p className="text-xs text-gray-500">Contacten</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalReleases}</p>
					<p className="text-xs text-gray-500">Persberichten</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalSent}</p>
					<p className="text-xs text-gray-500">Verstuurd</p>
				</div>
				<div className="rounded-lg border border-gray-200 bg-white p-4 text-center">
					<p className="text-2xl font-bold text-gray-900">{totalPublished}</p>
					<p className="text-xs text-gray-500">Gepubliceerd</p>
				</div>
			</div>

			{/* Type filters */}
			<div className="flex flex-wrap gap-2">
				{typeFilters.map((f) => (
					<Link
						key={f.value}
						href={buildFilterUrl(f.value, tierFilter)}
						className={`rounded-md px-3 py-1.5 text-sm font-medium ${
							typeFilter === f.value
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						{f.label}
					</Link>
				))}
				<span className="mx-2 self-center text-gray-300">|</span>
				{(["alle", "1", "2", "3"] as TierFilter[]).map((t) => (
					<Link
						key={t}
						href={buildFilterUrl(typeFilter, t)}
						className={`rounded-md px-3 py-1.5 text-sm font-medium ${
							tierFilter === t
								? "bg-gray-900 text-white"
								: "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						{t === "alle" ? "Alle tiers" : `Tier ${t}`}
					</Link>
				))}
			</div>

			<p className="text-sm text-gray-500">{contacts.length} contacten</p>

			{contacts.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Geen contacten gevonden</p>
				</div>
			) : (
				<div className="space-y-2">
					{contacts.map((contact) => (
						<div key={contact.id} className="rounded-lg border border-gray-200 bg-white px-4 py-3">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-2">
										<span className="text-sm font-medium text-gray-900">
											{contact.organization}
										</span>
										<span
											className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
												TYPE_COLORS[contact.type] ?? "bg-gray-100 text-gray-600"
											}`}
										>
											{TYPE_LABELS[contact.type] ?? contact.type}
										</span>
										<span
											className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-medium ${
												TIER_COLORS[contact.tier] ?? TIER_COLORS[3]
											}`}
										>
											{TIER_LABELS[contact.tier] ?? `Tier ${contact.tier}`}
										</span>
									</div>
									<div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-500">
										{contact.contact_name && <span>{contact.contact_name}</span>}
										{contact.email && (
											<a
												href={`mailto:${contact.email}`}
												className="text-gray-600 hover:text-gray-900 hover:underline"
											>
												{contact.email}
											</a>
										)}
										{contact.phone && <span>{contact.phone}</span>}
										{contact.website && (
											<a
												href={contact.website}
												target="_blank"
												rel="noopener noreferrer"
												className="text-gray-600 hover:text-gray-900 hover:underline"
											>
												{new URL(contact.website).hostname}
											</a>
										)}
										{contact.coverage_area && (
											<span className="text-gray-400">{contact.coverage_area}</span>
										)}
									</div>
									{contact.notes && <p className="mt-1 text-xs text-gray-400">{contact.notes}</p>}
									{contact.last_contacted_at && (
										<p className="mt-1 text-[10px] text-gray-400">
											Laatst benaderd:{" "}
											{new Date(contact.last_contacted_at * 1000).toLocaleDateString("nl-NL")}
										</p>
									)}
								</div>
								<PressContactActions contact={contact} />
							</div>
						</div>
					))}
				</div>
			)}

			{/* Add contact form */}
			<details className="rounded-lg border border-gray-200 bg-white">
				<summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50">
					Contact toevoegen
				</summary>
				<form
					action="/api/admin/pers/contact"
					method="POST"
					className="border-t border-gray-200 px-4 py-4"
				>
					<div className="grid gap-4 sm:grid-cols-2">
						<div>
							<label htmlFor="organization" className="block text-xs font-medium text-gray-700">
								Organisatie *
							</label>
							<input
								id="organization"
								name="organization"
								type="text"
								required
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label htmlFor="contact_name" className="block text-xs font-medium text-gray-700">
								Contactpersoon
							</label>
							<input
								id="contact_name"
								name="contact_name"
								type="text"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label htmlFor="type" className="block text-xs font-medium text-gray-700">
								Type *
							</label>
							<select
								id="type"
								name="type"
								required
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							>
								<option value="dagblad">Dagblad</option>
								<option value="weekblad">Weekblad</option>
								<option value="omroep">Omroep</option>
								<option value="online">Online</option>
								<option value="magazine">Magazine</option>
								<option value="organisatie">Organisatie</option>
								<option value="gemeente">Gemeente</option>
							</select>
						</div>
						<div>
							<label htmlFor="tier" className="block text-xs font-medium text-gray-700">
								Prioriteit
							</label>
							<select
								id="tier"
								name="tier"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							>
								<option value="1">Tier 1 — Hoogste prioriteit</option>
								<option value="2">Tier 2 — Hoge prioriteit</option>
								<option value="3" selected>
									Tier 3 — Standaard
								</option>
							</select>
						</div>
						<div>
							<label htmlFor="email" className="block text-xs font-medium text-gray-700">
								E-mail
							</label>
							<input
								id="email"
								name="email"
								type="email"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label htmlFor="phone" className="block text-xs font-medium text-gray-700">
								Telefoon
							</label>
							<input
								id="phone"
								name="phone"
								type="text"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label htmlFor="website" className="block text-xs font-medium text-gray-700">
								Website
							</label>
							<input
								id="website"
								name="website"
								type="url"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
						<div>
							<label htmlFor="coverage_area" className="block text-xs font-medium text-gray-700">
								Dekkingsgebied
							</label>
							<input
								id="coverage_area"
								name="coverage_area"
								type="text"
								placeholder="bijv. Kempen, Brabant, Eindhoven"
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
						<div className="sm:col-span-2">
							<label htmlFor="notes" className="block text-xs font-medium text-gray-700">
								Notities
							</label>
							<textarea
								id="notes"
								name="notes"
								rows={2}
								className="mt-1 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm"
							/>
						</div>
					</div>
					<div className="mt-4">
						<button
							type="submit"
							className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
						>
							Toevoegen
						</button>
					</div>
				</form>
			</details>
		</div>
	);
}
