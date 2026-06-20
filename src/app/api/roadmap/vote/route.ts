import { sqlite } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { extractIp, isValidEmail, makeEmailHash, makeVoterHash } from "@/lib/survey-hash";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

/**
 * POST /api/roadmap/vote
 *
 * Body: { itemId: number, email?: string }
 *
 * Returns: { ok: true, itemId, voteCount: number, counted: boolean }
 *
 * Idempotent: re-voting from the same (ip,ua) on the same item returns
 * `counted: false` with the current count — no error, no double count.
 *
 * Rate limit: 30 votes per hour per voter hash (prevents a single user from
 * spamming votes across many different items).
 */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	const headerList = await headers();
	const ip = extractIp(headerList);
	const ua = headerList.get("user-agent") ?? "";
	const voterHash = makeVoterHash(ip, ua);

	// Rate limit per voter hash, not raw IP — stable across proxies.
	// 100 votes/uur is ruim voor de 64+ items op de roadmap; serverkant dedupt
	// per (item, voter) sowieso, dus deze limiet is puur tegen spam-gedrag.
	const { success } = rateLimit(`roadmap-vote:${voterHash}`, 100, 60 * 60 * 1000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel stemmen. Probeer het over een uur opnieuw." },
			{ status: 429 },
		);
	}

	let body: { itemId?: unknown; email?: unknown };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldige JSON" }, { status: 400 });
	}

	const itemId = Number(body.itemId);
	if (!Number.isInteger(itemId) || itemId < 1) {
		return NextResponse.json({ error: "Ongeldig item" }, { status: 400 });
	}

	let emailHash: string | null = null;
	if (typeof body.email === "string" && body.email.trim().length > 0) {
		const trimmed = body.email.trim();
		if (!isValidEmail(trimmed)) {
			return NextResponse.json({ error: "Ongeldig e-mailadres" }, { status: 400 });
		}
		emailHash = makeEmailHash(trimmed);
	}

	// Verify item exists (and is votable — any status except archived)
	const item = sqlite.prepare("SELECT id, status FROM roadmap_items WHERE id = ?").get(itemId) as
		| { id: number; status: string }
		| undefined;
	if (!item) {
		return NextResponse.json({ error: "Roadmap-item niet gevonden" }, { status: 404 });
	}
	if (item.status === "archived") {
		return NextResponse.json(
			{ error: "Dit item is gearchiveerd en accepteert geen stemmen meer" },
			{ status: 409 },
		);
	}

	const now = Math.floor(Date.now() / 1000);

	// Atomic: insert-or-ignore via unique index, then recompute count inside
	// a transaction so vote_count_cached stays coherent even under concurrency.
	const tx = sqlite.transaction((itemIdParam: number) => {
		const insertResult = sqlite
			.prepare(
				`INSERT OR IGNORE INTO roadmap_votes
				   (roadmap_item_id, vote_type, voter_hash, voter_email_hash, created_at)
				 VALUES (?, 'up', ?, ?, ?)`,
			)
			.run(itemIdParam, voterHash, emailHash, now);

		const inserted = insertResult.changes > 0;

		// If we inserted a brand-new vote, bump the cached count.
		if (inserted) {
			sqlite
				.prepare(
					"UPDATE roadmap_items SET vote_count_cached = vote_count_cached + 1, updated_at = ? WHERE id = ?",
				)
				.run(now, itemIdParam);
		}

		const row = sqlite
			.prepare("SELECT vote_count_cached FROM roadmap_items WHERE id = ?")
			.get(itemIdParam) as { vote_count_cached: number };

		return { inserted, count: row.vote_count_cached };
	});

	const result = tx(itemId);

	// Response shape matches RoadmapVoteResponse in src/lib/roadmap/types.ts.
	// `counted` = true when this request registered a new vote, false when it
	// was a duplicate from the same voter on the same item.
	return NextResponse.json({
		ok: true as const,
		itemId,
		voteCount: result.count,
		counted: result.inserted,
	});
}
