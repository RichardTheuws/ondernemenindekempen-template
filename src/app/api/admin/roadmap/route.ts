import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { isValidOrigin } from "@/lib/security";
import { NextResponse } from "next/server";

const VALID_PILLARS = new Set([
	"profielen",
	"leden",
	"community",
	"content",
	"zoeken",
	"communicatie",
	"data",
	"platform",
]);
const VALID_AUDIENCES = new Set([
	"visitor",
	"claimed_business",
	"association_owner",
	"member",
	"admin",
	"all",
]);
const VALID_COMPLEXITIES = new Set(["S", "M", "L", "XL"]);
const VALID_STATUSES = new Set(["idea", "planned", "in_progress", "live", "archived"]);

/** GET /api/admin/roadmap — full list including idea/archived. */
export async function GET() {
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	const rows = sqlite
		.prepare(
			`SELECT id, slug, title, description, pillar, audience, complexity, status,
			        priority_order, vote_count_cached, created_at, updated_at
			 FROM roadmap_items ORDER BY priority_order ASC, id ASC`,
		)
		.all();

	return NextResponse.json({ items: rows });
}

/** POST /api/admin/roadmap — create new item. */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	let body: Record<string, unknown>;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldige JSON" }, { status: 400 });
	}

	const slug = String(body.slug ?? "").trim();
	const title = String(body.title ?? "").trim();
	const description = String(body.description ?? "").trim();
	const pillar = String(body.pillar ?? "").trim();
	const audience = String(body.audience ?? "").trim();
	const complexity = String(body.complexity ?? "").trim();
	const status = String(body.status ?? "idea").trim();
	const priorityOrder = Number(body.priorityOrder ?? 0);

	if (!slug || !/^[a-z0-9-]{1,100}$/.test(slug)) {
		return NextResponse.json({ error: "Ongeldige slug" }, { status: 400 });
	}
	if (!title || title.length > 80) {
		return NextResponse.json({ error: "Title is verplicht en max 80 tekens" }, { status: 400 });
	}
	if (!description) {
		return NextResponse.json({ error: "Description is verplicht" }, { status: 400 });
	}
	if (!VALID_PILLARS.has(pillar)) {
		return NextResponse.json({ error: "Ongeldige pillar" }, { status: 400 });
	}
	if (!VALID_AUDIENCES.has(audience)) {
		return NextResponse.json({ error: "Ongeldige audience" }, { status: 400 });
	}
	if (!VALID_COMPLEXITIES.has(complexity)) {
		return NextResponse.json({ error: "Ongeldige complexity" }, { status: 400 });
	}
	if (!VALID_STATUSES.has(status)) {
		return NextResponse.json({ error: "Ongeldige status" }, { status: 400 });
	}
	if (!Number.isInteger(priorityOrder)) {
		return NextResponse.json({ error: "priorityOrder moet integer zijn" }, { status: 400 });
	}

	const now = Math.floor(Date.now() / 1000);
	try {
		const result = sqlite
			.prepare(
				`INSERT INTO roadmap_items
				   (slug, title, description, pillar, audience, complexity, status,
				    priority_order, vote_count_cached, created_at, updated_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
			)
			.run(slug, title, description, pillar, audience, complexity, status, priorityOrder, now, now);
		return NextResponse.json(
			{ success: true, id: Number(result.lastInsertRowid) },
			{ status: 201 },
		);
	} catch (error) {
		// Unique constraint violation on slug
		if (error instanceof Error && error.message.includes("UNIQUE")) {
			return NextResponse.json({ error: "Slug bestaat al" }, { status: 409 });
		}
		throw error;
	}
}
