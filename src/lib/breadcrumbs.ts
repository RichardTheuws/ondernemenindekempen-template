import { SITE_URL } from "./constants";

export function buildBreadcrumbSchema(items: { name: string; url?: string }[]) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, i) => ({
			"@type": "ListItem",
			position: i + 1,
			name: item.name,
			...(item.url ? { item: `${SITE_URL}${item.url}` } : {}),
		})),
	};
}
