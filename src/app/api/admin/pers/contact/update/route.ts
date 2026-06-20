import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const formData = await request.formData();
	const id = Number(formData.get("id"));
	const now = Math.floor(Date.now() / 1000);

	sqlite
		.prepare(
			"UPDATE press_contacts SET organization = ?, contact_name = ?, type = ?, email = ?, phone = ?, website = ?, coverage_area = ?, tier = ?, notes = ?, status = ?, updated_at = ? WHERE id = ?",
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
			formData.get("status") || "active",
			now,
			id,
		);

	return Response.json({ ok: true });
}
