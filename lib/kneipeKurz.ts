import type { SupabaseClient } from "@supabase/supabase-js";
import { fuelle, ortAusAdresse } from "@/lib/seo";
import { getDictionary, type Locale } from "@/lib/i18n/translations";

// Das Nötigste über eine Kneipe für Seitentitel und Vorschaubild
export async function ladeKneipeKurz(supabase: SupabaseClient, id: string, locale: Locale) {
  const dict = getDictionary(locale);
  const { data: kneipe } = await supabase
    .from("kneipen")
    .select("name, adresse, kneipentyp")
    .eq("id", id)
    .maybeSingle();
  if (!kneipe) return null;
  const { data: bewertungen } = await supabase
    .from("bewertungen")
    .select("rating")
    .eq("kneipe_id", id);
  const ratings = (bewertungen ?? []).map((b: { rating: number }) => b.rating);
  const anzahl = ratings.length;
  const schnitt = anzahl > 0 ? ratings.reduce((a, b) => a + b, 0) / anzahl : null;
  const typen = dict.optionen.kneipentyp as Record<string, string>;
  const typ = (kneipe.kneipentyp && typen[kneipe.kneipentyp]) || dict.seo.kneipeTypStandard;
  const ort = ortAusAdresse(kneipe.adresse);
  const bewertungenText =
    anzahl === 0
      ? dict.seo.nochNichtBewertet
      : anzahl === 1
        ? dict.seo.bewertungEinzahl
        : fuelle(dict.seo.bewertungMehrzahl, { anzahl });
  return {
    name: kneipe.name as string,
    ort,
    typ,
    anzahl,
    schnitt:
      schnitt === null
        ? null
        : schnitt.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    bewertungenText,
  };
}
