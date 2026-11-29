import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import welt from "@/lib/statistik/welt.json";
import { SEITEN_URL } from "@/lib/seo";

// /sitemap.xml: öffentliche Seiten, Statistik je Bereich und alle
// eingetragenen Kneipen. Wird höchstens einmal pro Tag neu erzeugt.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const feste: MetadataRoute.Sitemap = [
    { url: `${SEITEN_URL}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SEITEN_URL}/statistik`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SEITEN_URL}/ueber`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SEITEN_URL}/register`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SEITEN_URL}/impressum`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SEITEN_URL}/datenschutz`, changeFrequency: "yearly", priority: 0.1 },
  ];

  const statistik: MetadataRoute.Sitemap = Object.keys(welt.bereiche)
    .filter((b) => b !== "welt")
    .map((b) => ({
      url: `${SEITEN_URL}/statistik?bereich=${b}`,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    }));

  let kneipen: MetadataRoute.Sitemap = [];
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data } = await supabase.from("kneipen").select("id, created_at").limit(50000);
    kneipen = (data ?? []).map((k) => ({
      url: `${SEITEN_URL}/kneipen/${k.id}`,
      lastModified: k.created_at ?? undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));
  } catch {
    // Datenbank nicht erreichbar (z. B. pausiert) - dann ohne Kneipen
  }

  return [...feste, ...statistik, ...kneipen];
}
