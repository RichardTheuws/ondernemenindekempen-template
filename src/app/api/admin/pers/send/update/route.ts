import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const formData = await request.formData();
	const id = Number(formData.get("id"));
	const status = formData.get("status") as string;
	const responseNotes = formData.get("response_notes") as string;
	const publishedUrl = formData.get("published_url") as string;

	sqlite
		.prepare(
			"UPDATE press_sends SET status = ?, response_notes = ?, published_url = ? WHERE id = ?",
		)
		.run(status, responseNotes || null, publishedUrl || null, id);

	return Response.json({ ok: true });
}
