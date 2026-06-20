import { headers } from "next/headers";
import Link from "next/link";

interface AdminSurveyRow {
	slug: string;
	title: string;
	responseCount: number;
	isActive: boolean;
	createdAt: string | null;
}

async function fetchAdminSurveys(): Promise<AdminSurveyRow[]> {
	try {
		const h = await headers();
		const host = h.get("host") ?? "www.ondernemenindekempen.nl";
		const proto = host.startsWith("localhost") ? "http" : "https";
		const cookie = h.get("cookie") ?? "";
		const res = await fetch(`${proto}://${host}/api/admin/surveys`, {
			cache: "no-store",
			headers: { cookie },
		});
		if (!res.ok) throw new Error(`status ${res.status}`);
		const data = await res.json();
		return Array.isArray(data?.surveys) ? (data.surveys as AdminSurveyRow[]) : [];
	} catch {
		return [];
	}
}

export default async function AdminSurveysPage() {
	const surveys = await fetchAdminSurveys();

	return (
		<div className="space-y-6">
			<h1 className="font-bold text-2xl text-gray-900">Vragenlijsten</h1>

			<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200">
					<thead className="bg-gray-50">
						<tr>
							<th className="px-4 py-3 text-left font-medium text-gray-500 text-xs uppercase">
								Titel
							</th>
							<th className="px-4 py-3 text-left font-medium text-gray-500 text-xs uppercase">
								Slug
							</th>
							<th className="px-4 py-3 text-right font-medium text-gray-500 text-xs uppercase">
								Responses
							</th>
							<th className="px-4 py-3 text-left font-medium text-gray-500 text-xs uppercase">
								Status
							</th>
							<th className="px-4 py-3 text-right font-medium text-gray-500 text-xs uppercase">
								Acties
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{surveys.map((s) => (
							<tr key={s.slug}>
								<td className="px-4 py-3 text-gray-900 text-sm">
									<div className="font-medium">{s.title}</div>
									{s.createdAt ? (
										<div className="text-gray-500 text-xs">
											Aangemaakt {new Date(s.createdAt).toLocaleDateString("nl-NL")}
										</div>
									) : null}
								</td>
								<td className="px-4 py-3 font-mono text-gray-600 text-xs">{s.slug}</td>
								<td className="px-4 py-3 text-right text-gray-700 text-sm">{s.responseCount}</td>
								<td className="px-4 py-3 text-sm">
									{s.isActive ? (
										<span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 text-xs">
											Actief
										</span>
									) : (
										<span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 font-medium text-gray-600 text-xs">
											Inactief
										</span>
									)}
								</td>
								<td className="px-4 py-3 text-right text-sm">
									<Link
										href={`/survey/${s.slug}`}
										target="_blank"
										rel="noopener"
										className="text-[#0C7ABF] hover:underline"
									>
										Bekijk
									</Link>
									<span className="mx-2 text-gray-300">·</span>
									<a
										href={`/api/admin/surveys/${s.slug}/responses.csv`}
										className="text-[#0C7ABF] hover:underline"
									>
										Export
									</a>
								</td>
							</tr>
						))}
					</tbody>
				</table>
				{surveys.length === 0 ? (
					<p className="p-6 text-center text-gray-500 text-sm">
						Nog geen vragenlijsten zichtbaar. De API-agent levert data zodra /api/admin/surveys live
						is.
					</p>
				) : null}
			</div>
		</div>
	);
}
