import { SITE_URL } from "@/lib/constants";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
	return {
		rules: [
			{
				userAgent: "*",
				allow: "/",
				disallow: ["/api/", "/admin/", "/profiel/", "/preview/"],
			},
		],
		sitemap: `${SITE_URL}/sitemap-index.xml`,
	};
}
