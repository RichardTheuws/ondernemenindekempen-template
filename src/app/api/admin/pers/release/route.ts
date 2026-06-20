import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { redirect } from "next/navigation";

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const formData = await request.formData();
	const now = Math.floor(Date.now() / 1000);

	const result = sqlite
		.prepare(
			`INSERT INTO press_releases (title, subtitle, content, status, created_at, updated_at)
			 VALUES (?, ?, ?, 'draft', ?, ?)`,
		)
		.run(
			formData.get("title"),
			formData.get("subtitle") || null,
			formData.get("content"),
			now,
			now,
		);

	redirect(`/admin/pers/releases/${result.lastInsertRowid}`);
}
