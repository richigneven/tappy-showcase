import Link from "next/link";
import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import { kartenLink, namenLink } from "@/lib/kartenAdresse";
import { landName } from "@/lib/statistik/namen";
import welt from "@/lib/statistik/welt.json";
import Abschnitt from "./Abschnitt";
import BalkenListe from "./BalkenListe";
import LaenderRanking from "./LaenderRanking";
import TypMix from "./TypMix";
import StatistikLive from "./StatistikLive";

// Schlanke Statistik für Welt, Kontinent oder Land (vorberechnet von
// supabase/daten/statistik_welt.py -> lib/statistik/welt.json). Deutschland
// hat zusätzlich die ausführliche DeutschlandStatistik.

const ZOOM_STADT = 15;
const ZOOM_HOTSPOT = 16;
const ZOOM_KNEIPE = 17;
const TYPMIX_LAENDER = 15;

type BereichDaten = (typeof welt.bereiche)["welt"];

export default function BereichStatistik({ bereich }: { bereich: string }) {
  const dict = getServerDictionary();
  const t = dict.statistik;
  const locale = getServerLocale();
  const zahlFormat = locale === "en" ? "en-GB" : "de-DE";
  const zahl = (x: number) => x.toLocaleString(zahlFormat);
  const prozent = (x: number) => `${Math.round(x * 100)} %`;
  const land = (code: string) => landName(code, locale);

  const daten = welt.bereiche[bereich as keyof typeof welt.bereiche] as BereichDaten;
  // Regionen (US-Bundesstaaten) verhalten sich wie ein Land
  const istLand = bereich in welt.laender || bereich in welt.regionen;
  const laenderListe = "laender" in daten ? daten.laender : [];

  const name =
    bereich === "welt"
      ? null
      : istLand
        ? land(bereich)
        : t.kontinente[bereich as keyof typeof t.kontinente] ?? bereich;

  const hotspot = daten.hotspots[0];
  const kacheln: { wert: string; label: string; zusatz?: string }[] = [
    { wert: zahl(daten.gesamt), label: t.kachelGesamt },
    {
      wert: zahl(hotspot.anzahl),
      label: t.kachelHotspot,
      zusatz: [hotspot.ort, istLand ? null : land(hotspot.land)].filter(Boolean).join(" · "),
    },
    { wert: prozent(daten.anteilOeffnungszeiten), label: t.kachelOeffnungszeiten },
    istLand
      ? { wert: prozent(daten.anteilWebseite), label: t.kachelWebseite }
      : { wert: zahl(laenderListe.length), label: t.kachelLaender },
  ];

  const extreme = [
    { titel: t.nord, ...daten.extreme.nord },
    { titel: t.sued, ...daten.extreme.sued },
    { titel: t.ost, ...daten.extreme.ost },
    { titel: t.west, ...daten.extreme.west },
  ];

  return (
    <>
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {name ? `${name} ${t.titelBereich}` : t.titelWelt}
      </h1>
      <p className="text-sm opacity-80 mb-2">{t.einleitungBereich}</p>
      <p className="text-xs opacity-60 mb-8">{t.kartenTipp}</p>

      {/* Nur teilweise erfasste Länder (z. B. USA): Hinweis auf der Seite des
          Landes, seines Kontinents und der Welt */}
      {welt.unvollstaendig
        .filter(
          (code) =>
            bereich === "welt" ||
            bereich === code ||
            welt.laender[code as keyof typeof welt.laender] === bereich
        )
        .map((code) => (
          <p
            key={code}
            className="text-sm mb-8 rounded-lg border border-warn/50 bg-warn/10 px-4 py-3"
          >
            {t.unvollstaendig[code as keyof typeof t.unvollstaendig]}
          </p>
        ))}

      {bereich === "welt" && (
        <div className="mb-10">
          <StatistikLive osmGesamt={daten.gesamt} nurNaehe />
        </div>
      )}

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
        <TypMix
          gesamt={daten.typen}
          zeilenHinweis={t.typMixLaenderHinweis}
          zeilen={laenderListe.slice(0, TYPMIX_LAENDER).map((l) => ({
            schluessel: l.code,
            label: land(l.code),
            typen: l.typen,
          }))}
        />
      </Abschnitt>

      {laenderListe.length > 0 && (
        <Abschnitt titel={t.laenderTitelWelt}>
          <LaenderRanking
            hinweis={t.laenderRankingHinweis}
            eintraege={laenderListe.map((l) => ({
              schluessel: l.code,
              label: land(l.code),
              anzahl: l.anzahl,
              proHunderttausend: l.proHunderttausend,
              href: `/statistik?bereich=${l.code}`,
            }))}
          />
        </Abschnitt>
      )}

      <Abschnitt titel={t.staedteTitel} hinweis={t.staedteHinweis}>
        <BalkenListe
          eintraege={daten.staedte.map((s) => ({
            schluessel: `${s.name}-${s.land}`,
            label: s.name,
            zusatz: istLand ? null : land(s.land),
            wert: s.anzahl,
            anzeige: zahl(s.anzahl),
            href: kartenLink(s.lat, s.lng, ZOOM_STADT),
          }))}
        />
      </Abschnitt>

      <Abschnitt titel={t.hotspotsTitel} hinweis={t.hotspotsHinweis}>
        <BalkenListe
          eintraege={daten.hotspots.map((h) => ({
            schluessel: `${h.lat}-${h.lng}`,
            label: h.ort ?? "–",
            zusatz: istLand ? null : land(h.land),
            wert: h.anzahl,
            anzeige: zahl(h.anzahl),
            href: kartenLink(h.lat, h.lng, ZOOM_HOTSPOT),
          }))}
        />
      </Abschnitt>

      <Abschnitt titel={t.namenTitel}>
        <BalkenListe
          eintraege={daten.namen.map((n) => ({
            schluessel: n.name,
            label: n.name,
            wert: n.anzahl,
            anzeige: zahl(n.anzahl),
            href: namenLink(n.name, istLand ? bereich : undefined),
          }))}
        />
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
              <div className="text-xs opacity-70">
                {[e.ort, istLand ? null : land(e.land)].filter(Boolean).join(" · ")}
              </div>
            </Link>
          ))}
        </div>
      </Abschnitt>

      <p className="text-xs opacity-60">
        {t.quelle} {new Date(welt.stand).toLocaleDateString(zahlFormat)}.{" "}
        {laenderListe.length > 0 && t.einwohnerQuelleWelt}
      </p>

      {/* Versteckter Zugang zum Tresengeflüster: klein und unauffällig */}
      <div className="mt-10 text-right">
        <Link
          href="/statistik/tresengefluester"
          className="text-[11px] text-cream/30 hover:text-brass-400 transition-colors"
        >
          {dict.tresengefluester.psst}
        </Link>
      </div>
    </>
  );
}
