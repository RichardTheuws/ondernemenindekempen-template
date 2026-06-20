import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { isValidOrigin } from "@/lib/security";

export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return Response.json({ error: "Ongeldige herkomst" }, { status: 403 });
	}

	const admin = await validateSession();
	if (!admin) {
		return Response.json({ error: "Niet ingelogd als beheerder" }, { status: 401 });
	}

	const body = await request.json();
	const { entityType, entityId } = body as { entityType: string; entityId: number };

	if (!entityType || !entityId || typeof entityId !== "number") {
		return Response.json({ error: "Ongeldig verzoek" }, { status: 400 });
	}

	try {
		if (entityType === "business") {
			// Remove all related data
			sqlite.prepare("DELETE FROM business_categories WHERE business_id = ?").run(entityId);
			sqlite.prepare("DELETE FROM business_tags WHERE business_id = ?").run(entityId);
			sqlite
				.prepare(
					"DELETE FROM profile_edit_history WHERE entity_type = 'business' AND entity_id = ?",
				)
				.run(entityId);
			sqlite
				.prepare("DELETE FROM entity_news WHERE entity_type = 'business' AND entity_id = ?")
				.run(entityId);
			sqlite
				.prepare("DELETE FROM events WHERE entity_type = 'business' AND entity_id = ?")
				.run(entityId);
			sqlite
				.prepare("DELETE FROM messages WHERE entity_type = 'business' AND entity_id = ?")
				.run(entityId);
			sqlite
				.prepare("DELETE FROM business_reports WHERE entity_type = 'business' AND entity_id = ?")
				.run(entityId);
			sqlite.prepare("DELETE FROM magic_claim_tokens WHERE business_id = ?").run(entityId);
			sqlite
				.prepare("DELETE FROM claims WHERE entity_type = 'business' AND entity_id = ?")
				.run(entityId);
			sqlite.prepare("DELETE FROM businesses WHERE id = ?").run(entityId);

			// Rebuild FTS index
			try {
				const { rebuildFts } = await import("@/lib/db/search");
				rebuildFts();
			} catch {}
		} else if (entityType === "news") {
			sqlite.prepare("DELETE FROM entity_news WHERE id = ?").run(entityId);
		} else if (entityType === "event") {
			sqlite.prepare("DELETE FROM events WHERE id = ?").run(entityId);
		} else {
			return Response.json({ error: "Onbekend type" }, { status: 400 });
		}

		return Response.json({ success: true });
	} catch (error) {
		console.error(`Admin delete failed: ${entityType}#${entityId}`, error);
		return Response.json({ error: "Verwijderen mislukt" }, { status: 500 });
	}
}
