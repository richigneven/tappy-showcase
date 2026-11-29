import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import statistik from "@/lib/statistik/deutschland.json";
import BalkenListe from "./BalkenListe";
import LaenderRanking from "./LaenderRanking";
import TypMix from "./TypMix";
import StatistikLive from "./StatistikLive";
import Abschnitt from "./Abschnitt";
import Link from "next/link";
import { kartenLink, namenLink } from "@/lib/kartenAdresse";

// Zoomstufen beim Sprung auf die Karte (ab 14 werden Kneipen geladen)
const ZOOM_STADT = 15;
const ZOOM_HOTSPOT = 16;
const ZOOM_MEILE = 17;
const ZOOM_KNEIPE = 17;

// Ausführliche Deutschland-Statistik (Bereich "DE" auf /statistik) aus den
// ~30.000 OSM-Kneipen. Die Zahlen sind
// vorberechnet (supabase/daten/statistik_berechnen.py ->
// lib/statistik/deutschland.json); live kommen nur Tappy-Abdeckung und
// "In deiner Nähe" (StatistikLive).

export default function DeutschlandStatistik() {
  const dict = getServerDictionary();
  const t = dict.statistik;
  const locale = getServerLocale();
  const zahl = (x: number) => x.toLocaleString(locale === "en" ? "en-GB" : "de-DE");
  const landName = (name: string) => t.laender[name as keyof typeof t.laender] ?? name;

  const hotspot = statistik.hotspots[0];
  const kacheln: { wert: string; label: string; zusatz?: string }[] = [
    { wert: zahl(statistik.gesamt), label: t.kachelGesamt },
    {
      wert: zahl(hotspot.anzahl),
      label: t.kachelHotspot,
      zusatz: [hotspot.ort, hotspot.strasse].filter(Boolean).join(" · "),
    },
    { wert: zahl(statistik.namen.zumZur), label: t.kachelZumZur },
    { wert: zahl(statistik.namen.irisch), label: t.kachelIrisch },
  ];

  const typMixZeilen = [...statistik.laender]
    .map((l) => ({ schluessel: l.name, label: landName(l.name), typen: l.typen }))
    .sort((a, b) => {
      const anteil = (z: typeof a) =>
        z.typen.biergarten / (z.typen.pub + z.typen.bar + z.typen.biergarten + z.typen.club || 1);
      return anteil(b) - anteil(a);
    });

  const extreme = [
    { titel: t.nord, ...statistik.extreme.nord },
    { titel: t.sued, ...statistik.extreme.sued },
    { titel: t.ost, ...statistik.extreme.ost },
    { titel: t.west, ...statistik.extreme.west },
  ];

  return (
    <>
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">{t.titel}</h1>
      <p className="text-sm opacity-80 mb-2">{t.einleitung}</p>
      <p className="text-xs opacity-60 mb-8">{t.kartenTipp}</p>

      <div className="mb-10">
        <StatistikLive osmGesamt={statistik.gesamt} />
      </div>

      <div className="grid grid-cols-2 gap-3 mb-10">
        {kacheln.map((k) => (
          <div key={k.label} className="bg-bar-800 border border-bar-700 rounded-lg px-4 py-3">
            <div className="font-display font-bold text-2xl text-brass-500 tabular-nums">
              {k.wert}
            </div>
            <div className="text-xs opacity-80">{k.label}</div>
            {k.zusatz && <div className="text-xs opacity-60 mt-0.5">{k.zusatz}</div>}
          </div>
        ))}
      </div>

      <Abschnitt titel={t.typenTitel}>
        <TypMix gesamt={statistik.typen} zeilen={typMixZeilen} />
      </Abschnitt>

      <Abschnitt titel={t.laenderTitel}>
        <LaenderRanking
          hinweis={t.laenderHinweis}
          eintraege={statistik.laender.map((l) => ({
            schluessel: l.name,
            label: landName(l.name),
            anzahl: l.anzahl,
            proHunderttausend: l.proHunderttausend,
          }))}
        />
      </Abschnitt>

      <Abschnitt titel={t.staedteTitel} hinweis={t.staedteHinweis}>
        <BalkenListe
          eintraege={statistik.staedte.map((s) => ({
            schluessel: s.name,
            label: s.name,
            wert: s.anzahl,
            anzeige: zahl(s.anzahl),
            href: kartenLink(s.lat, s.lng, ZOOM_STADT),
          }))}
        />
      </Abschnitt>

      <Abschnitt titel={t.meilenTitel} hinweis={t.meilenHinweis}>
        <BalkenListe
          eintraege={statistik.kneipenmeilen.map((m) => ({
            schluessel: `${m.strasse}-${m.ort}`,
            label: m.strasse,
            zusatz: m.ort,
            wert: m.anzahl,
            anzeige: zahl(m.anzahl),
            href: kartenLink(m.lat, m.lng, ZOOM_MEILE),
          }))}
        />
      </Abschnitt>

      <Abschnitt titel={t.hotspotsTitel} hinweis={t.hotspotsHinweis}>
        <BalkenListe
          eintraege={statistik.hotspots.map((h) => ({
            schluessel: `${h.lat}-${h.lng}`,
            label: h.ort ?? "–",
            zusatz: h.strasse,
            wert: h.anzahl,
            anzeige: zahl(h.anzahl),
            href: kartenLink(h.lat, h.lng, ZOOM_HOTSPOT),
          }))}
        />
      </Abschnitt>

      <Abschnitt titel={t.namenTitel}>
        <BalkenListe
          eintraege={statistik.namen.haeufigste.map((n) => ({
            schluessel: n.name,
            label: n.name,
            wert: n.anzahl,
            anzeige: zahl(n.anzahl),
            href: namenLink(n.name, "DE"),
          }))}
        />
        <div className="bg-bar-800 border border-bar-700 rounded-lg px-4 py-3 mt-5">
          <div className="text-xs opacity-70 mb-1">{t.laengsterTitel}</div>
          <div className="font-display font-semibold">„{statistik.namen.laengster}“</div>
          {statistik.namen.laengsterOrt && (
            <div className="text-xs opacity-60 mt-0.5">{statistik.namen.laengsterOrt}</div>
          )}
        </div>
      </Abschnitt>

      <Abschnitt titel={t.extremeTitel}>
        <div className="grid grid-cols-2 gap-3">
          {extreme.map((e) => (
            <Link
              key={e.titel}
              href={kartenLink(e.lat, e.lng, ZOOM_KNEIPE, { osmId: e.osmId })}
              className="block bg-bar-800 border border-bar-700 rounded-lg px-4 py-3 hover:border-brass-500 transition-colors"
            >
              <div className="text-xs opacity-70 mb-1">{e.titel}</div>
              <div className="font-semibold text-brass-400 underline decoration-brass-600 underline-offset-2">
                {e.name}
              </div>
              {e.ort && <div className="text-xs opacity-70">{e.ort}</div>}
            </Link>
          ))}
        </div>
      </Abschnitt>

      <p className="text-xs opacity-60">
        {t.quelle} {new Date(statistik.stand).toLocaleDateString(locale === "en" ? "en-GB" : "de-DE")}.{" "}
        {t.einwohnerQuelle}
      </p>
    </>
  );
}
