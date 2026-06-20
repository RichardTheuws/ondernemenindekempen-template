import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { redirect } from "next/navigation";

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const formData = await request.formData();
	const now = Math.floor(Date.now() / 1000);

	sqlite
		.prepare(
			`INSERT INTO press_contacts (organization, contact_name, type, email, phone, website, coverage_area, tier, notes, status, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
		)
		.run(
			formData.get("organization"),
			formData.get("contact_name") || null,
			formData.get("type"),
			formData.get("email") || null,
			formData.get("phone") || null,
			formData.get("website") || null,
			formData.get("coverage_area") || null,
			Number(formData.get("tier")) || 3,
			formData.get("notes") || null,
			now,
			now,
		);

	redirect("/admin/pers");
}
