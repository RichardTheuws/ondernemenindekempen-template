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

/** PATCH /api/admin/roadmap/[id] — partial update. Most common: status promotion. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isInteger(id) || id < 1) {
		return NextResponse.json({ error: "Ongeldig id" }, { status: 400 });
	}

	let body: Record<string, unknown>;
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldige JSON" }, { status: 400 });
	}

	const updates: string[] = [];
	const values: Array<string | number> = [];

	if ("title" in body) {
		const v = String(body.title ?? "").trim();
		if (!v || v.length > 80) {
			return NextResponse.json({ error: "Title leeg of te lang (max 80)" }, { status: 400 });
		}
		updates.push("title = ?");
		values.push(v);
	}
	if ("description" in body) {
		const v = String(body.description ?? "").trim();
		if (!v) return NextResponse.json({ error: "Description leeg" }, { status: 400 });
		updates.push("description = ?");
		values.push(v);
	}
	if ("pillar" in body) {
		const v = String(body.pillar ?? "").trim();
		if (!VALID_PILLARS.has(v))
			return NextResponse.json({ error: "Ongeldige pillar" }, { status: 400 });
		updates.push("pillar = ?");
		values.push(v);
	}
	if ("audience" in body) {
		const v = String(body.audience ?? "").trim();
		if (!VALID_AUDIENCES.has(v))
			return NextResponse.json({ error: "Ongeldige audience" }, { status: 400 });
		updates.push("audience = ?");
		values.push(v);
	}
	if ("complexity" in body) {
		const v = String(body.complexity ?? "").trim();
		if (!VALID_COMPLEXITIES.has(v))
			return NextResponse.json({ error: "Ongeldige complexity" }, { status: 400 });
		updates.push("complexity = ?");
		values.push(v);
	}
	if ("status" in body) {
		const v = String(body.status ?? "").trim();
		if (!VALID_STATUSES.has(v))
			return NextResponse.json({ error: "Ongeldige status" }, { status: 400 });
		updates.push("status = ?");
		values.push(v);
	}
	if ("priorityOrder" in body) {
		const v = Number(body.priorityOrder);
		if (!Number.isInteger(v))
			return NextResponse.json({ error: "priorityOrder moet integer zijn" }, { status: 400 });
		updates.push("priority_order = ?");
		values.push(v);
	}

	if (updates.length === 0) {
		return NextResponse.json({ error: "Niets om bij te werken" }, { status: 400 });
	}

	const now = Math.floor(Date.now() / 1000);
	updates.push("updated_at = ?");
	values.push(now);

	const result = sqlite
		.prepare(`UPDATE roadmap_items SET ${updates.join(", ")} WHERE id = ?`)
		.run(...values, id);

	if (result.changes === 0) {
		return NextResponse.json({ error: "Item niet gevonden" }, { status: 404 });
	}

	return NextResponse.json({ success: true });
}

/**
 * DELETE /api/admin/roadmap/[id] — hard delete. Only allowed for `idea` or
 * `archived` items; once something is planned/in_progress/live deleting it
 * would disconnect users who voted for it.
 */
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}
	const admin = await validateSession();
	if (!admin) return NextResponse.json({ error: "Niet ingelogd" }, { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isInteger(id) || id < 1) {
		return NextResponse.json({ error: "Ongeldig id" }, { status: 400 });
	}

	const item = sqlite.prepare("SELECT status FROM roadmap_items WHERE id = ?").get(id) as
		| { status: string }
		| undefined;
	if (!item) return NextResponse.json({ error: "Item niet gevonden" }, { status: 404 });

	if (item.status !== "idea" && item.status !== "archived") {
		return NextResponse.json(
			{ error: "Alleen idea/archived items mogen verwijderd worden. Zet anders op 'archived'." },
			{ status: 409 },
		);
	}

	// FK ON DELETE CASCADE takes roadmap_votes with it.
	sqlite.prepare("DELETE FROM roadmap_items WHERE id = ?").run(id);
	return NextResponse.json({ success: true });
}
