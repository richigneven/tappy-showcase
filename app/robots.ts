import type { MetadataRoute } from "next";
import { SEITEN_URL } from "@/lib/seo";

// /robots.txt: Suchmaschinen dürfen alles außer den Schnittstellen.
// Private Seiten (Profil, Formulare) tragen selbst "noindex".
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: `${SEITEN_URL}/sitemap.xml`,
  };
}
