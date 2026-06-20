import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const formData = await request.formData();
	const id = Number(formData.get("id"));

	sqlite.prepare("DELETE FROM press_sends WHERE press_contact_id = ?").run(id);
	sqlite.prepare("DELETE FROM press_contacts WHERE id = ?").run(id);

	return Response.json({ ok: true });
}
