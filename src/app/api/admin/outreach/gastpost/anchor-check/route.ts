import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

// Anchor-text-duplicate-check: returns count of OTHER gastpost-records met dezelfde
// (case-insensitive) anchor_text_planned. Gebruikt door form.tsx voor live warning
// over link-diversiteit.
export async function GET(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const url = new URL(request.url);
	const anchor = url.searchParams.get("anchor")?.trim();
	const excludeIdParam = url.searchParams.get("exclude_id");
	if (!anchor) return Response.json({ count: 0 });

	const excludeId = excludeIdParam ? Number(excludeIdParam) : null;
	const where = "LOWER(anchor_text_planned) = LOWER(?)";
	const rows = excludeId
		? (sqlite
				.prepare(`SELECT COUNT(*) as c FROM outreach_gastposts WHERE ${where} AND id != ?`)
				.get(anchor, excludeId) as { c: number })
		: (sqlite
				.prepare(`SELECT COUNT(*) as c FROM outreach_gastposts WHERE ${where}`)
				.get(anchor) as { c: number });

	return Response.json({ count: rows.c });
}
