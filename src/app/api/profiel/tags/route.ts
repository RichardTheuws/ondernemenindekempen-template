import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
	const session = await validateProfileSession();
	if (!session) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const { searchParams } = new URL(request.url);
	const q = (searchParams.get("q") ?? "").trim();

	if (!q || q.length < 1) {
		return NextResponse.json({ tags: [] });
	}

	const rows = sqlite
		.prepare("SELECT id, name FROM tags WHERE LOWER(name) LIKE LOWER(?) ORDER BY name LIMIT 10")
		.all(`${q}%`) as Array<{ id: number; name: string }>;

	return NextResponse.json({ tags: rows });
}
