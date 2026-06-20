import { assertClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import {
	LISTING_RATE_PER_DAY,
	ensureUniqueListingSlug,
	normalizeTypeForDb,
	toListingSummary,
} from "@/lib/classifieds/helpers";
import type {
	ClassifiedsListingSummary,
	CreateListingRequest,
	CreateListingResponse,
	ListingCountry,
	ListingFacets,
	ListingSort,
	ListingType,
	ListingsListResponse,
} from "@/lib/classifieds/types";
import {
	DEFAULT_CONTACT_PREFERENCES,
	LISTING_COUNTRIES,
	LISTING_DEFAULT_VALID_DAYS,
	LISTING_MAX_VALID_DAYS,
	LISTING_SORT_OPTIONS,
	LISTING_TYPES,
	canCreateListingAtPrice,
} from "@/lib/classifieds/types";
/**
 * GET  /api/vraag-en-aanbod — publieke lijst met filters + facets
 * POST /api/vraag-en-aanbod — nieuwe listing aanmaken
 *
 * Brief-05 §2.3 contract. Slug is publieke identifier, /[slug] endpoint
 * leeft onder dezelfde prefix.
 *
 * force-dynamic: list-respons is filter-afhankelijk (query + price + country)
 * en gebruikt waarschijnlijk een IP-afhankelijke country-inference in latere
 * UI-sprints. Sprint 3 serveert alles via raw SELECT (geen unstable_cache).
 */
import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { renderBodyMarkdown } from "@/lib/community/markdown";
import type { Pagination } from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";
const PAGE_SIZE = 20;
const PAGE_SIZE_MAX = 50;

// --- GET -----------------------------------------------------------------

export async function GET(request: Request) {
	try {
		await assertClassifiedsEnabled();

		const url = new URL(request.url);
		const params = url.searchParams;

		const type = params.get("type") as ListingType | null;
		if (type && !(LISTING_TYPES as readonly string[]).includes(type)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { type: "Onbekend type" },
			});
		}
		const country = params.get("country") as ListingCountry | null;
		if (country && !(LISTING_COUNTRIES as readonly string[]).includes(country)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { country: "Onbekend land" },
			});
		}
		const categoryIdRaw = params.get("categoryId");
		const categoryId = categoryIdRaw ? Number(categoryIdRaw) : null;
		if (categoryIdRaw && !Number.isFinite(categoryId)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { categoryId: "Ongeldig" },
			});
		}
		const gemeente = params.get("gemeente") || null;
		const priceMinRaw = params.get("priceMin");
		const priceMaxRaw = params.get("priceMax");
		const priceMin = priceMinRaw ? Number(priceMinRaw) : null;
		const priceMax = priceMaxRaw ? Number(priceMaxRaw) : null;
		const q = params.get("q")?.trim() || null;
		let sort = (params.get("sort") as ListingSort) || "newest";
		if (!(LISTING_SORT_OPTIONS as readonly string[]).includes(sort)) {
			sort = "newest";
		}
		const page = Math.max(1, Number(params.get("page") ?? 1));
		const perPageRaw = Number(params.get("perPage") ?? PAGE_SIZE);
		const perPage = Math.min(
			PAGE_SIZE_MAX,
			Math.max(1, Number.isFinite(perPageRaw) ? perPageRaw : PAGE_SIZE),
		);
		const offset = (page - 1) * perPage;

		const now = Math.floor(Date.now() / 1000);
		const where: string[] = ["l.status = 'published'", "l.deleted_at IS NULL", "l.valid_until > ?"];
		const args: (string | number)[] = [now];

		if (type) {
			where.push("l.type = ?");
			args.push(normalizeTypeForDb(type));
		}
		if (country) {
			where.push("l.country = ?");
			args.push(country);
		}
		if (categoryId && Number.isFinite(categoryId)) {
			where.push("l.category_id = ?");
			args.push(categoryId);
		}
		if (gemeente) {
			where.push("l.gemeente_slug = ?");
			args.push(gemeente);
		}
		if (priceMin !== null && Number.isFinite(priceMin)) {
			where.push("l.price_cents >= ?");
			args.push(priceMin);
		}
		if (priceMax !== null && Number.isFinite(priceMax)) {
			where.push("l.price_cents <= ?");
			args.push(priceMax);
		}
		if (q) {
			// Simple LIKE — full FTS5 is available via /api/community/search.
			// Here we cover the "filter on list-page" UX which benefits from
			// substring-match on title/description.
			where.push("(l.title LIKE ? OR l.description LIKE ?)");
			const like = `%${q}%`;
			args.push(like, like);
		}

		let orderBy = "l.created_at DESC";
		switch (sort) {
			case "ending_soon":
				orderBy = "l.valid_until ASC";
				break;
			case "price_asc":
				orderBy = "l.price_cents ASC NULLS LAST";
				break;
			case "price_desc":
				orderBy = "l.price_cents DESC NULLS LAST";
				break;
			default:
				orderBy = "l.created_at DESC";
		}

		const rows = sqlite
			.prepare(
				`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
				   FROM classifieds_listings l
				   LEFT JOIN profile_users u ON u.id = l.author_id
				   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
				   LEFT JOIN categories cat ON cat.id = l.category_id
				  WHERE ${where.join(" AND ")}
				  ORDER BY ${orderBy}
				  LIMIT ? OFFSET ?`,
			)
			.all(...args, perPage, offset) as Parameters<typeof toListingSummary>[0][];

		const listings: ClassifiedsListingSummary[] = rows.map(toListingSummary);

		const totalRow = sqlite
			.prepare(
				`SELECT COUNT(*) as n
				   FROM classifieds_listings l
				  WHERE ${where.join(" AND ")}`,
			)
			.get(...args) as { n: number };

		const pagination: Pagination = {
			page,
			perPage,
			total: totalRow.n,
			hasMore: page * perPage < totalRow.n,
		};

		// Facets — aggregated over the *unfiltered-by-selected-facet* dataset.
		// v1 simplification: we compute facets over the filtered result-set
		// (excluding the type/country filter currently applied). This biases the
		// UI but is cheap; Sprint 4 can revisit with per-facet query-rewrite.
		const typesFacet = computeFacet(
			`SELECT l.type as key, COUNT(*) as n FROM classifieds_listings l
			  WHERE l.status='published' AND l.deleted_at IS NULL AND l.valid_until > ?
			  GROUP BY l.type`,
			[now],
		);
		const countriesFacet = computeFacet(
			`SELECT l.country as key, COUNT(*) as n FROM classifieds_listings l
			  WHERE l.status='published' AND l.deleted_at IS NULL AND l.valid_until > ?
			  GROUP BY l.country`,
			[now],
		);
		const categoriesFacetRows = sqlite
			.prepare(
				`SELECT c.id, c.name, COUNT(l.id) AS n
				   FROM categories c
				   JOIN classifieds_listings l ON l.category_id = c.id
				  WHERE l.status='published' AND l.deleted_at IS NULL AND l.valid_until > ?
				  GROUP BY c.id, c.name
				  ORDER BY n DESC
				  LIMIT 20`,
			)
			.all(now) as Array<{ id: number; name: string; n: number }>;
		const gemeentenFacetRows = sqlite
			.prepare(
				`SELECT g.slug, g.name, COUNT(l.id) AS n
				   FROM gemeenten g
				   JOIN classifieds_listings l ON l.gemeente_slug = g.slug
				  WHERE l.status='published' AND l.deleted_at IS NULL AND l.valid_until > ?
				  GROUP BY g.slug, g.name
				  ORDER BY n DESC
				  LIMIT 20`,
			)
			.all(now) as Array<{ slug: string; name: string; n: number }>;

		// Normalise overflow_werk key back to "overflow" for API consistency.
		const typesFacetNormalised: Record<ListingType, number> = {
			aanbod: typesFacet.aanbod ?? 0,
			vraag: typesFacet.vraag ?? 0,
			samenwerking: typesFacet.samenwerking ?? 0,
			overstock: typesFacet.overstock ?? 0,
			overflow: (typesFacet.overflow ?? 0) + (typesFacet.overflow_werk ?? 0),
		};

		const facets: ListingFacets = {
			types: typesFacetNormalised,
			countries: {
				nl: countriesFacet.nl ?? 0,
				be: countriesFacet.be ?? 0,
			},
			categories: categoriesFacetRows.map((r) => ({ id: r.id, name: r.name, count: r.n })),
			gemeenten: gemeentenFacetRows.map((r) => ({ slug: r.slug, name: r.name, count: r.n })),
		};

		const body: ListingsListResponse = { listings, pagination, facets };
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}

function computeFacet(sql: string, args: (string | number)[]): Record<string, number> {
	const rows = sqlite.prepare(sql).all(...args) as Array<{ key: string; n: number }>;
	const out: Record<string, number> = {};
	for (const r of rows) out[r.key] = r.n;
	return out;
}

// --- POST ----------------------------------------------------------------

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertClassifiedsEnabled();
		const user = await requireProfileSession();
		const body = await parseJson<CreateListingRequest>(request);

		// Honeypot — never log source IP on hit (weakens the trap).
		if (body.websiteUrl && body.websiteUrl.length > 0) {
			throw new CommunityError("E_HONEYPOT_TRIGGERED");
		}

		// Validation.
		const title = (body.title ?? "").trim();
		validateField(title.length >= 6, "title", "Minimaal 6 tekens");
		validateField(title.length <= 120, "title", "Maximaal 120 tekens");
		const description = (body.description ?? "").trim();
		if (description.length < 20) throw new CommunityError("E_BODY_TOO_SHORT");
		if (description.length > 10000) throw new CommunityError("E_BODY_TOO_LONG");
		validateField(
			(LISTING_TYPES as readonly string[]).includes(body.type),
			"type",
			"Onbekend type",
		);
		validateField(
			(LISTING_COUNTRIES as readonly string[]).includes(body.country),
			"country",
			"Kies NL of BE",
		);

		if (body.categoryId !== undefined && body.categoryId !== null) {
			const cat = sqlite.prepare("SELECT id FROM categories WHERE id = ?").get(body.categoryId) as
				| { id: number }
				| undefined;
			if (!cat) throw new CommunityError("E_CATEGORY_NOT_FOUND");
		}

		if (body.gemeenteSlug) {
			const g = sqlite
				.prepare("SELECT slug FROM gemeenten WHERE slug = ?")
				.get(body.gemeenteSlug) as { slug: string } | undefined;
			if (!g) {
				throw new CommunityError("E_VALIDATION_FAILED", {
					fields: { gemeenteSlug: "Onbekende gemeente" },
				});
			}
		}

		// Price-trust gate: >= €10K needs trust >= 2.
		const priceCents = body.priceCents ?? null;
		if (priceCents !== null && !Number.isFinite(priceCents)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { priceCents: "Ongeldige prijs" },
			});
		}
		if (!canCreateListingAtPrice(priceCents, user.trustLevel) && !user.isModerator) {
			throw new CommunityError("E_POLICY_PRICE_GATE");
		}

		// valid_until_days clamp.
		const daysRaw = body.validUntilDays ?? LISTING_DEFAULT_VALID_DAYS;
		const days = Math.max(1, Math.min(LISTING_MAX_VALID_DAYS, Math.floor(daysRaw)));

		// Rate-limit per user/day.
		const dailyLimit = LISTING_RATE_PER_DAY[user.trustLevel];
		applyRateLimit({
			key: `listing_post:${user.id}`,
			limit: dailyLimit,
			windowMs: 24 * 60 * 60 * 1000,
			code: "E_LISTING_RATE_LIMIT",
		});

		const now = Math.floor(Date.now() / 1000);
		const validUntil = now + days * 86400;
		const rendered = renderBodyMarkdown(description);
		const slug = ensureUniqueListingSlug(title);

		const contactPrefs = body.contactPreferences ?? DEFAULT_CONTACT_PREFERENCES;
		// At least one contact-method must be enabled so users can actually react.
		if (
			!contactPrefs.messaging &&
			!contactPrefs.email &&
			!contactPrefs.phone &&
			!contactPrefs.telegram
		) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { contactPreferences: "Kies minstens één contactmethode" },
			});
		}

		const res = sqlite
			.prepare(
				`INSERT INTO classifieds_listings (
					slug, author_id, type, category_id, title, description, description_html,
					price_cents, price_vat_included, currency, valid_until,
					gemeente_slug, country, status, contact_preferences,
					view_count, contact_count, report_count, created_at, updated_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'EUR', ?, ?, ?, 'published', ?, 0, 0, 0, ?, ?)`,
			)
			.run(
				slug,
				user.id,
				normalizeTypeForDb(body.type),
				body.categoryId ?? null,
				title,
				description,
				rendered.html,
				priceCents,
				body.priceVatIncluded ? 1 : 0,
				validUntil,
				body.gemeenteSlug ?? null,
				body.country,
				JSON.stringify(contactPrefs),
				now,
				now,
			);
		const listingId = Number(res.lastInsertRowid);

		const response: CreateListingResponse = {
			ok: true,
			listingId,
			slug,
			status: "published",
			url: `${BASE_URL}/vraag-en-aanbod/${slug}`,
		};
		return successResponse(response, { status: 201 });
	} catch (err) {
		return toErrorResponse(err);
	}
}
