import { db } from "@/lib/db";
import { gemeenten } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

interface GemeenteEntry {
	slug: string;
	name: string;
	dorpen: string[];
}

let cache: GemeenteEntry[] | null = null;

function getAll(): GemeenteEntry[] {
	if (cache) return cache;

	try {
		cache = db
			.select({
				slug: gemeenten.slug,
				name: gemeenten.name,
				dorpen: gemeenten.dorpen,
			})
			.from(gemeenten)
			.where(eq(gemeenten.status, "active"))
			.all()
			.map((r) => ({
				slug: r.slug,
				name: r.name,
				dorpen: (r.dorpen as string[]) ?? [],
			}));
	} catch {
		cache = [];
	}

	return cache;
}

/**
 * Detect gemeente slug from location text by matching against
 * gemeente names and their dorpen (villages).
 */
export function detectGemeente(text: string): string | null {
	if (!text) return null;

	const lower = text.toLowerCase();
	const entries = getAll();

	// First try exact gemeente name match
	for (const entry of entries) {
		if (lower.includes(entry.name.toLowerCase())) {
			return entry.slug;
		}
	}

	// Then try dorpen match
	for (const entry of entries) {
		for (const dorp of entry.dorpen) {
			if (lower.includes(dorp.toLowerCase())) {
				return entry.slug;
			}
		}
	}

	return null;
}
