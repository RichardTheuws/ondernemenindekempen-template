export const SITE_URL = "https://www.ondernemenindekempen.nl";

/**
 * Build a Next.js Metadata `alternates` object with self-referential hreflang
 * tags. OIDK serves one Dutch site to both the Dutch (nl-NL) and Belgian
 * (nl-BE) Kempen audience, so every indexable page declares the same regional
 * targets pointing to its own canonical URL — mirroring the sitewide-default
 * in `app/layout.tsx`. Pass a root-relative path (e.g. `/regio/bergeijk`);
 * `metadataBase` resolves it to an absolute URL.
 */
export function hreflangAlternates(path: string) {
	return {
		canonical: path,
		languages: {
			"nl-NL": path,
			"nl-BE": path,
			nl: path,
			"x-default": path,
		},
	};
}
