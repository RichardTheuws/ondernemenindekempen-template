import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { isValidOrigin } from "@/lib/security";
import { NextResponse } from "next/server";

function escapeCsvField(value: unknown): string {
	const str = String(value ?? "");
	if (/^[=+\-@\t\r]/.test(str)) return `"'${str.replace(/"/g, '""')}"`;
	if (str.includes(",") || str.includes('"') || str.includes("\n"))
		return `"${str.replace(/"/g, '""')}"`;
	return str;
}

export async function GET(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 403 });
	}

	const user = await validateSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const { searchParams } = new URL(request.url);
	const type = searchParams.get("type") ?? "subscribers";

	if (type === "subscribers") {
		const rows = sqlite
			.prepare(
				"SELECT id, email, name, gemeente, status, created_at FROM subscribers ORDER BY created_at DESC",
			)
			.all() as Array<Record<string, unknown>>;

		const header = "id,email,naam,gemeente,status,aangemeld\n";
		const csv =
			header +
			rows
				.map((r) =>
					[
						r.id,
						escapeCsvField(r.email),
						escapeCsvField(r.name),
						escapeCsvField(r.gemeente),
						r.status,
						r.created_at ?? "",
					].join(","),
				)
				.join("\n");

		return new NextResponse(csv, {
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": `attachment; filename="abonnees-${Date.now()}.csv"`,
			},
		});
	}

	if (type === "businesses") {
		const rows = sqlite
			.prepare(
				"SELECT id, name, slug, city, street, postal_code, phone, website, kvk_number, status FROM businesses ORDER BY name ASC",
			)
			.all() as Array<Record<string, unknown>>;

		const header = "id,naam,slug,stad,straat,postcode,telefoon,website,kvk,status\n";
		const csv =
			header +
			rows
				.map((r) =>
					[
						r.id,
						escapeCsvField(r.name),
						r.slug,
						escapeCsvField(r.city),
						escapeCsvField(r.street),
						r.postal_code ?? "",
						escapeCsvField(r.phone),
						escapeCsvField(r.website),
						r.kvk_number ?? "",
						r.status,
					].join(","),
				)
				.join("\n");

		return new NextResponse(csv, {
			headers: {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": `attachment; filename="bedrijven-${Date.now()}.csv"`,
			},
		});
	}

	return NextResponse.json({ error: "Ongeldig exporttype" }, { status: 400 });
}
