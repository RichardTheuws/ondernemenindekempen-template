import { trackSearchQuery } from "@/lib/analytics";
import { db } from "@/lib/db";
import { articles, associations, businesses } from "@/lib/db/schema";
import { searchBusinessIds } from "@/lib/db/search";
import { rateLimit } from "@/lib/rate-limit";
import { inArray, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(ip, 30, 60_000);
	if (!success) {
		return NextResponse.json(
			{ error: "Te veel aanvragen. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	const query = request.nextUrl.searchParams.get("q")?.trim()?.slice(0, 200);

	if (!query || query.length < 2) {
		return NextResponse.json({ businesses: [], associations: [], articles: [] });
	}

	// Search businesses via FTS5
	const ftsIds = searchBusinessIds(query);
	let businessResults: Array<{
		slug: string;
		name: string;
		city: string | null;
		shortDescription: string | null;
	}> = [];

	if (ftsIds && ftsIds.length > 0) {
		businessResults = db
			.select({
				slug: businesses.slug,
				name: businesses.name,
				city: businesses.city,
				shortDescription: businesses.shortDescription,
			})
			.from(businesses)
			.where(inArray(businesses.id, ftsIds.slice(0, 8)))
			.all();
	} else if (ftsIds === null) {
		// FTS unavailable, fallback to LIKE
		const pattern = `%${query}%`;
		businessResults = db
			.select({
				slug: businesses.slug,
				name: businesses.name,
				city: businesses.city,
				shortDescription: businesses.shortDescription,
			})
			.from(businesses)
			.where(
				sql`${businesses.status} = 'active' AND (${businesses.name} LIKE ${pattern} OR ${businesses.shortDescription} LIKE ${pattern} OR ${businesses.city} LIKE ${pattern})`,
			)
			.limit(8)
			.all();
	}

	// Search associations (ondernemersverenigingen) by name, description and location.
	// Small table (~50 rows) so a LIKE scan is fine — no FTS index needed.
	const associationPattern = `%${query}%`;
	const associationResults = db
		.select({
			slug: associations.slug,
			name: associations.name,
			location: associations.location,
		})
		.from(associations)
		.where(
			sql`${associations.status} = 'active' AND (${associations.name} LIKE ${associationPattern} OR ${associations.description} LIKE ${associationPattern} OR ${associations.location} LIKE ${associationPattern})`,
		)
		.limit(4)
		.all();

	// Search articles by title and excerpt
	const articlePattern = `%${query}%`;
	const articleResults = db
		.select({
			slug: articles.slug,
			title: articles.title,
			excerpt: articles.excerpt,
			category: articles.category,
		})
		.from(articles)
		.where(
			sql`${articles.publishedAt} IS NOT NULL AND ${articles.publishedAt} <= unixepoch() AND (${articles.title} LIKE ${articlePattern} OR ${articles.excerpt} LIKE ${articlePattern})`,
		)
		.limit(4)
		.all();

	// Track search query (fire-and-forget)
	trackSearchQuery(
		query,
		businessResults.length + associationResults.length + articleResults.length,
		"instant",
	);

	return NextResponse.json({
		businesses: businessResults.map((b) => ({
			slug: b.slug,
			name: b.name,
			city: b.city,
			description: b.shortDescription?.slice(0, 80) ?? null,
		})),
		associations: associationResults.map((a) => ({
			slug: a.slug,
			name: a.name,
			location: a.location,
		})),
		articles: articleResults.map((a) => ({
			slug: a.slug,
			title: a.title,
			category: a.category,
		})),
	});
}
