import Link from "next/link";
import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import { seitenMetadaten, fuelle } from "@/lib/seo";
import { namenLink } from "@/lib/kartenAdresse";
import { landName } from "@/lib/statistik/namen";
import kurios from "@/lib/statistik/tresengefluester.json";

// Tresengeflüster: Kuriositäten aus allen OSM-Kneipen. Bewusst versteckt -
// nur über das kleine "Psst …" unten auf /statistik erreichbar, nicht in
// der Sitemap, nicht in Suchmaschinen. Die Zahlen berechnet
// supabase/daten/statistik_welt.py (-> lib/statistik/tresengefluester.json),
// die Texte stehen in dict.tresengefluester.fakten.<id>.
// Als Funktion, nicht als Konstante: die Sprache kommt aus dem Cookie, das
// es beim Bauen noch nicht gibt (sonst bricht der Vercel-Build ab)
export function generateMetadata() {
  return seitenMetadaten("tresengefluester", { privat: true });
}

type Fakt = {
  id: string;
  werte: Record<string, string | number>;
  karte: { name: string; land?: string } | null;
};

export default function TresengefluesterPage() {
  const dict = getServerDictionary();
  const t = dict.tresengefluester;
  const locale = getServerLocale();
  const zahlFormat = locale === "en" ? "en-GB" : "de-DE";

  // Zahlen formatieren, Ländercodes (Schlüssel land…/…Land) in Namen umwandeln
  const aufbereiten = (werte: Fakt["werte"]) =>
    Object.fromEntries(
      Object.entries(werte).map(([k, v]) => [
        k,
        typeof v === "number"
          ? v.toLocaleString(zahlFormat)
          : /^land\d?$|Land$/.test(k)
            ? landName(v, locale)
            : v,
      ])
    );

  const fakten = (kurios.fakten as unknown as Fakt[]).filter((f) => f.id in t.fakten);

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <Link href="/statistik" className="text-sm text-brass-500 underline">
        {t.zurueck}
      </Link>
      <h1 className="font-display font-bold text-3xl text-brass-500 mt-4 mb-2">🤫 {t.titel}</h1>
      <p className="text-sm opacity-80 mb-8">
        {fuelle(t.einleitung, { n: kurios.gesamt.toLocaleString(zahlFormat) })}
      </p>

      <div className="flex flex-col gap-4">
        {fakten.map((f) => {
          const text = t.fakten[f.id as keyof typeof t.fakten];
          return (
            <div key={f.id} className="bg-bar-800 border border-bar-700 rounded-2xl px-5 py-4">
              <div className="font-display text-lg font-semibold text-brass-400 mb-1">
                {text.titel}
              </div>
              <p className="text-[15px] leading-relaxed text-cream/90">
                {fuelle(text.text, aufbereiten(f.werte))}
              </p>
              {f.karte && (
                <Link
                  href={namenLink(f.karte.name, f.karte.land)}
                  className="inline-block mt-2 text-xs text-brass-500 underline"
                >
                  {t.aufKarte}
                </Link>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs opacity-60 mt-8">
        {dict.statistik.quelle} {new Date(kurios.stand).toLocaleDateString(zahlFormat)}.
      </p>
    </div>
  );
}
