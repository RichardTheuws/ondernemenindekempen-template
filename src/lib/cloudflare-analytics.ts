/**
 * Cloudflare GraphQL Analytics API client.
 * Privacy-vriendelijke edge-statistieken op infrastructuur-niveau.
 * Vereist CLOUDFLARE_API_TOKEN + CLOUDFLARE_ZONE_ID env-vars.
 *
 * Free zone-plan limits:
 *   - httpRequests1dGroups: daily aggregates, lange historie (gebruikt voor trends)
 *   - httpRequestsAdaptiveGroups: max 1-dag window (gebruikt voor breakdowns)
 */

const GRAPHQL_ENDPOINT = "https://api.cloudflare.com/client/v4/graphql";

export interface DailyStats {
	date: string;
	requests: number;
	pageViews: number;
	uniques: number;
	bytes: number;
	threats: number;
	cachedRequests: number;
	cachedBytes: number;
}

export interface CountryStats {
	country: string;
	requests: number;
	bytes: number;
}

export interface StatusStats {
	status: number;
	requests: number;
}

export interface PathStats {
	path: string;
	requests: number;
}

export interface CloudflareAnalytics {
	daily: DailyStats[];
	countries: CountryStats[];
	statuses: StatusStats[];
	humanPaths: PathStats[];
	prefetchPaths: PathStats[];
	cacheHitRatio: number;
	periodDays: number;
	breakdownWindowHours: number;
}

// Magic-link / claim-flow paden — door email security-scanners gepreft, niet door echte bezoekers.
// Synchroniseer met CLAIM_LINK_PATHS in src/lib/analytics.ts.
const PREFETCH_PATH_PREFIXES = ["/profiel-claimen", "/claim/", "/uitnodiging/", "/inloggen/magic"];

function isPrefetchPath(path: string): boolean {
	return PREFETCH_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

interface GraphQLResponse {
	data?: {
		viewer?: {
			zones?: Array<{
				httpRequests1dGroups?: Array<{
					dimensions: { date: string };
					sum: {
						requests: number;
						pageViews: number;
						bytes: number;
						threats: number;
						cachedRequests: number;
						cachedBytes: number;
					};
					uniq: { uniques: number };
				}>;
				countries?: Array<{
					count: number;
					dimensions: { clientCountryName: string };
					sum: { edgeResponseBytes: number };
				}>;
				statuses?: Array<{
					count: number;
					dimensions: { edgeResponseStatus: number };
				}>;
				topPaths?: Array<{
					count: number;
					dimensions: { clientRequestPath: string };
				}>;
			}>;
		};
	};
	errors?: Array<{ message: string }>;
}

function isoDate(daysAgo: number): string {
	const d = new Date();
	d.setUTCDate(d.getUTCDate() - daysAgo);
	return d.toISOString().split("T")[0];
}

function isoDateTimeHoursAgo(hours: number): string {
	const d = new Date();
	d.setUTCHours(d.getUTCHours() - hours, 0, 0, 0);
	return d.toISOString();
}

/**
 * Fetch edge-statistieken in one GraphQL request.
 * Returns null when credentials ontbreken (graceful degrade).
 */
export async function fetchCloudflareAnalytics(
	periodDays = 7,
	breakdownWindowHours = 23,
): Promise<CloudflareAnalytics | null> {
	const token = process.env.CLOUDFLARE_API_TOKEN;
	const zoneId = process.env.CLOUDFLARE_ZONE_ID;
	if (!token || !zoneId) return null;

	const dateGeq = isoDate(periodDays);
	const datetimeGeq = isoDateTimeHoursAgo(breakdownWindowHours);
	const dailyLimit = Math.min(periodDays + 1, 31);

	const query = `
		query EdgeAnalytics($zone: String!, $dateGeq: String!, $datetimeGeq: Time!) {
			viewer {
				zones(filter: { zoneTag: $zone }) {
					httpRequests1dGroups(
						limit: ${dailyLimit},
						filter: { date_geq: $dateGeq },
						orderBy: [date_DESC]
					) {
						dimensions { date }
						sum { requests pageViews bytes threats cachedRequests cachedBytes }
						uniq { uniques }
					}
					countries: httpRequestsAdaptiveGroups(
						limit: 15,
						filter: { datetime_geq: $datetimeGeq },
						orderBy: [count_DESC]
					) {
						count
						dimensions { clientCountryName }
						sum { edgeResponseBytes }
					}
					statuses: httpRequestsAdaptiveGroups(
						limit: 15,
						filter: { datetime_geq: $datetimeGeq },
						orderBy: [count_DESC]
					) {
						count
						dimensions { edgeResponseStatus }
					}
					topPaths: httpRequestsAdaptiveGroups(
						limit: 50,
						filter: { datetime_geq: $datetimeGeq, edgeResponseStatus: 200 },
						orderBy: [count_DESC]
					) {
						count
						dimensions { clientRequestPath }
					}
				}
			}
		}
	`;

	const res = await fetch(GRAPHQL_ENDPOINT, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${token}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			query,
			variables: { zone: zoneId, dateGeq, datetimeGeq },
		}),
		next: { revalidate: 300 },
	});

	if (!res.ok) {
		throw new Error(`Cloudflare API ${res.status}: ${await res.text()}`);
	}

	const json = (await res.json()) as GraphQLResponse;
	if (json.errors?.length) {
		throw new Error(`Cloudflare GraphQL: ${json.errors.map((e) => e.message).join(", ")}`);
	}

	const zone = json.data?.viewer?.zones?.[0];
	if (!zone) {
		return {
			daily: [],
			countries: [],
			statuses: [],
			humanPaths: [],
			prefetchPaths: [],
			cacheHitRatio: 0,
			periodDays,
			breakdownWindowHours,
		};
	}

	const daily: DailyStats[] = (zone.httpRequests1dGroups ?? []).map((d) => ({
		date: d.dimensions.date,
		requests: d.sum.requests,
		pageViews: d.sum.pageViews,
		uniques: d.uniq.uniques,
		bytes: d.sum.bytes,
		threats: d.sum.threats,
		cachedRequests: d.sum.cachedRequests,
		cachedBytes: d.sum.cachedBytes,
	}));

	const totalRequests = daily.reduce((s, d) => s + d.requests, 0);
	const cachedRequests = daily.reduce((s, d) => s + d.cachedRequests, 0);
	const cacheHitRatio = totalRequests > 0 ? cachedRequests / totalRequests : 0;

	return {
		daily,
		countries: (zone.countries ?? []).map((c) => ({
			country: c.dimensions.clientCountryName,
			requests: c.count,
			bytes: c.sum.edgeResponseBytes,
		})),
		statuses: (zone.statuses ?? []).map((s) => ({
			status: s.dimensions.edgeResponseStatus,
			requests: s.count,
		})),
		humanPaths: (zone.topPaths ?? [])
			.filter((p) => !isPrefetchPath(p.dimensions.clientRequestPath))
			.map((p) => ({ path: p.dimensions.clientRequestPath, requests: p.count })),
		prefetchPaths: (zone.topPaths ?? [])
			.filter((p) => isPrefetchPath(p.dimensions.clientRequestPath))
			.map((p) => ({ path: p.dimensions.clientRequestPath, requests: p.count })),
		cacheHitRatio,
		periodDays,
		breakdownWindowHours,
	};
}
