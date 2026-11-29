"use client";

import { useEffect, useRef, useState } from "react";
import type { Annehmlichkeit, EntertainmentOption, Kneipe, Kneipentyp } from "@/lib/types";
import type { OeffnungsFilter } from "@/lib/oeffnungszeiten";
import type { KneipenZielAuswahl, OrtZiel } from "@/lib/kartenBounds";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { createClient } from "@/lib/supabase/client";
import { ortAusOsm } from "@/lib/osmOrt";
import GlassMarkerIcon, { glasArtFuerKneipentyp } from "@/components/GlassMarkerIcon";
import { suchform } from "@/lib/suchform";

// Verzögerung, bevor die Ortssuche bei Tippen auslöst - vermeidet eine
// Anfrage pro Tastendruck an den öffentlichen Nominatim-Dienst.
const ORTSSUCHE_DEBOUNCE_MS = 600;
const ORTSSUCHE_MIN_LAENGE = 2;

// Namenssuche: eingetragene Kneipen ab 2 Zeichen (liegen schon im Browser),
// OSM-Kneipen ab 3 Zeichen über die Datenbank-Funktion kneipen_namenssuche
// (migration_kneipen_namenssuche.sql)
const NAMENSSUCHE_DEBOUNCE_MS = 300;
const NAMENSSUCHE_MIN_LAENGE_OSM = 3;
const MAX_TREFFER = 8;

type Treffer = {
  schluessel: string;
  name: string;
  ort: string | null;
  gefuellt: boolean;
  glas: ReturnType<typeof glasArtFuerKneipentyp>;
  entfernungKm: number | null;
  ziel: KneipenZielAuswahl;
};

type OsmTreffer = {
  osm_id: string;
  name: string;
  adresse: string | null;
  gebiet: string | null;
  land: string | null;
  lat: number;
  lng: number;
};

// Luftlinie in km (Haversine)
function entfernungKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

function formatiereKm(km: number, locale: string) {
  return km < 10
    ? km.toLocaleString(locale, { maximumFractionDigits: 1 })
    : Math.round(km).toLocaleString(locale);
}

type NominatimOrt = {
  display_name: string;
  lat: string;
  lon: string;
  boundingbox?: [string, string, string, string]; // [south, north, west, east]
};

const KNEIPENTYPEN: Kneipentyp[] = [
  "pub",
  "bar",
  "cocktailbar",
  "sportsbar",
  "biergarten",
  "club",
  "brauereigaststaette",
  "weinbar",
  "rooftop_bar",
  "shisha_lounge",
  "alkoholfreie_bar",
  "anderer_trinkspot",
];

const ANNEHMLICHKEITEN: Annehmlichkeit[] = [
  "sitzplaetze_draussen",
  "barrierearm",
  "wlan",
];

const ENTERTAINMENT_OPTIONEN: EntertainmentOption[] = [
  "live_musik",
  "kicker",
  "dart",
  "billard",
  "quiz_public_viewing",
];

const OEFFNUNGS_FILTER: OeffnungsFilter[] = ["jetzt_offen", "noch_2h", "noch_4h", "bis_6_uhr"];

const OEFFNUNGS_FILTER_LABEL_KEY = {
  jetzt_offen: "jetztOffen",
  noch_2h: "noch2h",
  noch_4h: "noch4h",
  bis_6_uhr: "bis6Uhr",
} as const;

function toggleInSet<T>(set: Set<T>, wert: T): Set<T> {
  const neu = new Set(set);
  if (neu.has(wert)) {
    neu.delete(wert);
  } else {
    neu.add(wert);
  }
  return neu;
}

export type KneipenFilterleisteProps = {
  suchtext: string;
  onSuchtextChange: (wert: string) => void;
  oeffnungsFilter: OeffnungsFilter | null;
  onOeffnungsFilterChange: (wert: OeffnungsFilter | null) => void;
  kneipentypFilter: Set<Kneipentyp>;
  onKneipentypFilterChange: (wert: Set<Kneipentyp>) => void;
  annehmlichkeitenFilter: Set<Annehmlichkeit>;
  onAnnehmlichkeitenFilterChange: (wert: Set<Annehmlichkeit>) => void;
  snacksFilter: boolean;
  onSnacksFilterChange: (wert: boolean) => void;
  entertainmentFilter: boolean;
  onEntertainmentFilterChange: (wert: boolean) => void;
  entertainmentOptionenFilter: Set<EntertainmentOption>;
  onEntertainmentOptionenFilterChange: (wert: Set<EntertainmentOption>) => void;
  onOrtGefunden?: (ziel: Omit<OrtZiel, "nonce">) => void;
  // Für die Namenssuche: alle eingetragenen Kneipen, Kartenmitte zum
  // Sortieren nach Nähe und was beim Antippen eines Treffers passiert
  kneipen?: Kneipe[];
  kartenMitte?: { lat: number; lng: number } | null;
  onKneipeGewaehlt?: (ziel: KneipenZielAuswahl) => void;
};

export default function KneipenFilterleiste({
  suchtext,
  onSuchtextChange,
  oeffnungsFilter,
  onOeffnungsFilterChange,
  kneipentypFilter,
  onKneipentypFilterChange,
  annehmlichkeitenFilter,
  onAnnehmlichkeitenFilterChange,
  snacksFilter,
  onSnacksFilterChange,
  entertainmentFilter,
  onEntertainmentFilterChange,
  entertainmentOptionenFilter,
  onEntertainmentOptionenFilterChange,
  onOrtGefunden,
  kneipen = [],
  kartenMitte = null,
  onKneipeGewaehlt,
}: KneipenFilterleisteProps) {
  const { dict, locale } = useTranslation();
  const [offenesPanel, setOffenesPanel] = useState<"kneipentyp" | "annehmlichkeiten" | null>(
    null
  );
  const [sucheOffen, setSucheOffen] = useState(suchtext.trim().length > 0);
  const [ortVorschlag, setOrtVorschlag] = useState<
    (Omit<OrtZiel, "nonce"> & { name: string }) | null
  >(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const abortRef = useRef<AbortController>();

  // Ortssuche läuft nebenher zur normalen Namens-/Adressfilterung mit -
  // findet z.B. "Köln" auch dann, wenn dort noch keine Kneipe eingetragen
  // ist, statt nur innerhalb bestehender Einträge zu suchen.
  useEffect(() => {
    setOrtVorschlag(null);
    const text = suchtext.trim();
    if (!sucheOffen || text.length < ORTSSUCHE_MIN_LAENGE) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
            text
          )}`,
          { signal: controller.signal }
        );
        const treffer: NominatimOrt[] = await res.json();
        const erster = treffer[0];
        if (!erster) return;

        const bounds = erster.boundingbox
          ? {
              south: Number(erster.boundingbox[0]),
              north: Number(erster.boundingbox[1]),
              west: Number(erster.boundingbox[2]),
              east: Number(erster.boundingbox[3]),
            }
          : undefined;

        setOrtVorschlag({
          name: erster.display_name,
          lat: Number(erster.lat),
          lng: Number(erster.lon),
          bounds,
        });
      } catch {
        // Ortssuche ist nur ein Zusatzangebot - bei Fehlern einfach ausblenden
      }
    }, ORTSSUCHE_DEBOUNCE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suchtext, sucheOffen]);

  // OSM-Kneipen per Name suchen (nach Nähe zur Kartenmitte sortiert)
  const [osmTreffer, setOsmTreffer] = useState<OsmTreffer[]>([]);
  const [osmSucheFertig, setOsmSucheFertig] = useState(false);
  const mitteRef = useRef(kartenMitte);
  mitteRef.current = kartenMitte;
  useEffect(() => {
    setOsmTreffer([]);
    setOsmSucheFertig(false);
    const text = suchtext.trim();
    if (!sucheOffen || !onKneipeGewaehlt || text.length < NAMENSSUCHE_MIN_LAENGE_OSM) return;

    let abgebrochen = false;
    const timer = setTimeout(async () => {
      const mitte = mitteRef.current ?? { lat: 51.16, lng: 10.45 };
      const { data, error } = await createClient().rpc("kneipen_namenssuche", {
        suchtext: text,
        lat0: mitte.lat,
        lng0: mitte.lng,
        anzahl: MAX_TREFFER,
      });
      if (abgebrochen) return;
      // Fehler (z. B. Migration noch nicht eingespielt): nur ohne OSM-Treffer
      setOsmTreffer(error ? [] : ((data ?? []) as OsmTreffer[]));
      setOsmSucheFertig(true);
    }, NAMENSSUCHE_DEBOUNCE_MS);
    return () => {
      abgebrochen = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suchtext, sucheOffen]);

  const suchtextKurz = suchform(suchtext.trim());
  const treffer: Treffer[] = [];
  if (onKneipeGewaehlt && suchtextKurz.length >= ORTSSUCHE_MIN_LAENGE) {
    const km = (p: { lat: number; lng: number }) =>
      kartenMitte ? entfernungKm(kartenMitte, p) : null;
    const tappy = kneipen
      .filter((k) => suchform(k.name).includes(suchtextKurz))
      .map((k) => ({ k, km: km(k) }))
      .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));
    for (const { k, km: entfernung } of tappy.slice(0, MAX_TREFFER)) {
      treffer.push({
        schluessel: k.id,
        name: k.name,
        ort: k.adresse?.split(", ").pop()?.replace(/^\d{4,5} /, "") || null,
        gefuellt: true,
        glas: glasArtFuerKneipentyp(k.kneipentyp),
        entfernungKm: entfernung,
        ziel: { art: "tappy", id: k.id, lat: k.lat, lng: k.lng },
      });
    }
    // Leere Gläser, die schon als Tappy-Kneipe eingetragen sind, nicht doppelt
    const eingetragen = new Set(kneipen.map((k) => k.osm_id).filter(Boolean));
    for (const o of osmTreffer) {
      if (treffer.length >= MAX_TREFFER) break;
      if (eingetragen.has(o.osm_id)) continue;
      treffer.push({
        schluessel: o.osm_id,
        name: o.name,
        ort: ortAusOsm(o),
        gefuellt: false,
        glas: "bier",
        entfernungKm: km(o),
        ziel: { art: "osm", osmId: o.osm_id, lat: o.lat, lng: o.lng },
      });
    }
  }
  const keineTreffer =
    !!onKneipeGewaehlt &&
    suchtextKurz.length >= NAMENSSUCHE_MIN_LAENGE_OSM &&
    osmSucheFertig &&
    treffer.length === 0;

  const annehmlichkeitenAnzahlAktiv =
    annehmlichkeitenFilter.size +
    entertainmentOptionenFilter.size +
    (snacksFilter ? 1 : 0) +
    (entertainmentFilter ? 1 : 0);

  const chipBasis =
    "shrink-0 text-xs font-medium px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap";
  const chipAktiv = "bg-brass-500 border-brass-500 text-bar-950";
  const chipInaktiv = "bg-bar-900/90 border-bar-700 text-cream";

  return (
    <div className="absolute inset-x-0 top-0 z-[1000] p-3 flex flex-col gap-2 pointer-events-none">
      {sucheOffen ? (
        <>
          <div className="pointer-events-auto flex items-center gap-2">
            <input
              type="text"
              autoFocus
              value={suchtext}
              onChange={(e) => onSuchtextChange(e.target.value)}
              placeholder={dict.kneipenListe.suchePlaceholder}
              className="flex-1 rounded-full border border-bar-700 bg-bar-900/95 text-cream placeholder:text-cream/50 px-4 py-2.5 text-sm outline-none focus:border-brass-500"
            />
            <button
              type="button"
              onClick={() => setSucheOffen(false)}
              aria-label={dict.kneipenListe.sucheSchliessen}
              className="shrink-0 flex items-center justify-center w-10 h-10 rounded-full border border-bar-700 bg-bar-900/95 text-cream"
            >
              ✕
            </button>
          </div>

          {(treffer.length > 0 || keineTreffer) && (
            <ul className="pointer-events-auto rounded-2xl border border-bar-700 bg-bar-900/95 text-cream overflow-hidden shadow-lg max-h-[50vh] overflow-y-auto">
              {treffer.map((t) => (
                <li key={t.schluessel} className="border-b border-bar-800 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => {
                      // Suchtext leeren, sonst bleiben alle anderen Gläser
                      // ausgegraut; Suche schließen, damit die Karte frei ist
                      onSuchtextChange("");
                      setSucheOffen(false);
                      onKneipeGewaehlt?.(t.ziel);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-bar-800"
                  >
                    <span className="shrink-0" aria-hidden="true">
                      <GlassMarkerIcon art={t.glas} gefuellt={t.gefuellt} size={20} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold truncate">{t.name}</span>
                      <span className="block text-xs text-cream/60 truncate">
                        {[t.ort, t.gefuellt ? dict.kneipenListe.trefferBeiTappy : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {t.entfernungKm != null && (
                      <span className="shrink-0 text-xs text-cream/60">
                        {formatiereKm(t.entfernungKm, locale)} km
                      </span>
                    )}
                  </button>
                </li>
              ))}
              {keineTreffer && (
                <li className="px-3 py-2 text-xs text-cream/60">
                  {dict.kneipenListe.keineKneipeGefunden}
                </li>
              )}
            </ul>
          )}

          {ortVorschlag && onOrtGefunden && (
            <button
              type="button"
              onClick={() => {
                // Suchtext löschen statt weiter als Namens-/Adressfilter
                // aktiv zu lassen - sonst wirken nach dem Sprung alle
                // Kneipen der neuen Stadt "ausgegraut", weil der Ortsname
                // (z.B. "Köln") kaum zu einem Kneipennamen passt.
                onSuchtextChange("");
                onOrtGefunden({
                  lat: ortVorschlag.lat,
                  lng: ortVorschlag.lng,
                  bounds: ortVorschlag.bounds,
                });
              }}
              className="pointer-events-auto self-start flex items-center gap-1.5 rounded-full border border-bar-700 bg-bar-900/95 text-cream px-3 py-1.5 text-xs max-w-full"
            >
              <span className="shrink-0">📍</span>
              <span className="truncate">
                {dict.kneipenListe.ortSpringenPraefix} {ortVorschlag.name}
              </span>
            </button>
          )}
        </>
      ) : (
        <div className="pointer-events-auto flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          <button
            type="button"
            onClick={() => setSucheOffen(true)}
            aria-label={dict.kneipenListe.sucheOeffnen}
            className={`shrink-0 flex items-center justify-center w-9 h-9 rounded-full border transition-colors ${
              suchtext.trim() ? chipAktiv : chipInaktiv
            }`}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="2" />
              <line
                x1="13.5"
                y1="13.5"
                x2="18"
                y2="18"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          {OEFFNUNGS_FILTER.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() =>
                onOeffnungsFilterChange(oeffnungsFilter === f ? null : f)
              }
              className={`${chipBasis} rounded-full ${
                oeffnungsFilter === f ? chipAktiv : chipInaktiv
              }`}
            >
              {dict.kneipenListe[OEFFNUNGS_FILTER_LABEL_KEY[f]]}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOffenesPanel(offenesPanel === "kneipentyp" ? null : "kneipentyp")}
            className={`${chipBasis} rounded-full ${
              kneipentypFilter.size > 0 || offenesPanel === "kneipentyp" ? chipAktiv : chipInaktiv
            }`}
          >
            {dict.kneipeForm.kneipentypLabel} {kneipentypFilter.size > 0 && `(${kneipentypFilter.size})`} ▾
          </button>

          <button
            type="button"
            onClick={() =>
              setOffenesPanel(offenesPanel === "annehmlichkeiten" ? null : "annehmlichkeiten")
            }
            className={`${chipBasis} rounded-full ${
              annehmlichkeitenAnzahlAktiv > 0 || offenesPanel === "annehmlichkeiten"
                ? chipAktiv
                : chipInaktiv
            }`}
          >
            {dict.kneipeForm.annehmlichkeitenLabel}{" "}
            {annehmlichkeitenAnzahlAktiv > 0 && `(${annehmlichkeitenAnzahlAktiv})`} ▾
          </button>
        </div>
      )}

      {offenesPanel && (
        <div className="pointer-events-auto rounded-xl border border-bar-700 bg-bar-900/95 p-3">
          <div className="flex flex-wrap gap-2 mb-3">
            {offenesPanel === "kneipentyp"
              ? KNEIPENTYPEN.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onKneipentypFilterChange(toggleInSet(kneipentypFilter, t))}
                    className={`text-xs font-medium px-3 py-1.5 rounded-md border transition-colors ${
                      kneipentypFilter.has(t) ? chipAktiv : chipInaktiv
                    }`}
                  >
                    {dict.optionen.kneipentyp[t]}
                  </button>
                ))
              : [
                  ...ANNEHMLICHKEITEN.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() =>
                        onAnnehmlichkeitenFilterChange(toggleInSet(annehmlichkeitenFilter, a))
                      }
                      className={`text-xs font-medium px-3 py-1.5 rounded-md border transition-colors ${
                        annehmlichkeitenFilter.has(a) ? chipAktiv : chipInaktiv
                      }`}
                    >
                      {dict.optionen.annehmlichkeiten[a]}
                    </button>
                  )),
                  <button
                    key="snacks"
                    type="button"
                    onClick={() => onSnacksFilterChange(!snacksFilter)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-md border transition-colors ${
                      snacksFilter ? chipAktiv : chipInaktiv
                    }`}
                  >
                    {dict.kneipeForm.snacksLabel}
                  </button>,
                  <button
                    key="entertainment"
                    type="button"
                    onClick={() => onEntertainmentFilterChange(!entertainmentFilter)}
                    className={`text-xs font-medium px-3 py-1.5 rounded-md border transition-colors ${
                      entertainmentFilter ? chipAktiv : chipInaktiv
                    }`}
                  >
                    {dict.kneipeForm.entertainmentLabel}
                  </button>,
                  ...ENTERTAINMENT_OPTIONEN.map((o) => (
                    <button
                      key={o}
                      type="button"
                      onClick={() =>
                        onEntertainmentOptionenFilterChange(
                          toggleInSet(entertainmentOptionenFilter, o)
                        )
                      }
                      className={`text-xs font-medium px-3 py-1.5 rounded-md border transition-colors ${
                        entertainmentOptionenFilter.has(o) ? chipAktiv : chipInaktiv
                      }`}
                    >
                      {dict.optionen.entertainmentOptionen[o]}
                    </button>
                  )),
                ]}
          </div>
          <div className="flex justify-between text-xs">
            <button
              type="button"
              className="text-cream/70 underline"
              onClick={() => {
                if (offenesPanel === "kneipentyp") {
                  onKneipentypFilterChange(new Set());
                } else {
                  onAnnehmlichkeitenFilterChange(new Set());
                  onSnacksFilterChange(false);
                  onEntertainmentFilterChange(false);
                  onEntertainmentOptionenFilterChange(new Set());
                }
              }}
            >
              {dict.kneipenListe.panelZuruecksetzen}
            </button>
            <button
              type="button"
              className="text-brass-500 underline"
              onClick={() => setOffenesPanel(null)}
            >
              {dict.kneipenListe.panelUebernehmen}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
