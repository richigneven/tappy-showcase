import welt from "@/lib/statistik/welt.json";
import type { Metadata } from "next";
import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import { landName } from "@/lib/statistik/namen";
import BereichAuswahl from "@/components/statistik/BereichAuswahl";
import BereichStatistik from "@/components/statistik/BereichStatistik";
import DeutschlandStatistik from "@/components/statistik/DeutschlandStatistik";

// Titel je Bereich, z. B. "Italien in Zahlen | Tappy"
export function generateMetadata({
  searchParams,
}: {
  searchParams?: { bereich?: string };
}): Metadata {
  const dict = getServerDictionary();
  const bereich = searchParams?.bereich ?? "welt";
  const kontinente = dict.statistik.kontinente as Record<string, string>;
  let titel: string;
  if (bereich === "DE") titel = dict.statistik.titel;
  else if (bereich in kontinente) titel = `${kontinente[bereich]} ${dict.statistik.titelBereich}`;
  else if (bereich in welt.laender || bereich in welt.regionen)
    titel = `${landName(bereich, getServerLocale())} ${dict.statistik.titelBereich}`;
  else titel = dict.statistik.titelWelt;
  return { title: titel, description: dict.seo.statistikBeschreibung };
}

// /statistik?bereich=welt | europa | suedamerika | <Ländercode>
// Welt, Kontinente und Länder: schlanke Statistik (BereichStatistik).
// Deutschland: ausführliche Statistik mit Bundesländern und Kneipenmeilen.
export default function StatistikPage({
  searchParams,
}: {
  searchParams?: { bereich?: string };
}) {
  const gewuenscht = searchParams?.bereich ?? "welt";
  const bereich = gewuenscht in welt.bereiche ? gewuenscht : "welt";
  const locale = getServerLocale();
  const laender = Object.keys(welt.laender)
    .map((code) => ({
      code,
      name: landName(code, locale),
      kontinent: welt.laender[code as keyof typeof welt.laender] as string,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
  // Bundesstaaten u. Ä. (welt.regionen), je Land
  const regionen = Object.entries(welt.regionen as Record<string, { land: string }>)
    .map(([code, r]) => ({ code, land: r.land, name: landName(code, locale) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <BereichAuswahl
        aktuell={bereich}
        kontinente={welt.kontinente}
        laender={laender}
        regionen={regionen}
      />
      {bereich === "DE" ? <DeutschlandStatistik /> : <BereichStatistik bereich={bereich} />}
    </div>
  );
}
