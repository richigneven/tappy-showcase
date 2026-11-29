"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { distanzInMetern, ohneVorhandeneKneipen } from "@/lib/osm";
import { STATISTIK_TYPEN, TYP_FARBEN, type StatistikTyp } from "./typFarben";

// Die einzigen Zahlen der Statistikseite, die live aus Supabase kommen:
// wie viel Tappy schon erkundet hat und was es rund um den Nutzer gibt.

// So heißt Deutschland im Feld "land" (Nominatim, je nach Browsersprache)
const DEUTSCHLAND = new Set(["Deutschland", "Germany"]);
const NAEHE_RADIUS_M = 1000;
// Suchkasten für 1 km: ca. 0,009° Breite, 0,0145° Länge in Mitteleuropa
const KASTEN = { lat: 0.0095, lng: 0.0145 };

type Abdeckung = { eingetragen: number; bewertet: number };
type Naehe =
  | { status: "aus" }
  | { status: "laden" }
  | { status: "fehler" }
  | { status: "fertig"; anzahl: number; haeufigster: StatistikTyp | null };

export default function StatistikLive({
  osmGesamt,
  nurNaehe = false,
}: {
  osmGesamt: number;
  // true = nur "In deiner Nähe" (Welt-Statistik), ohne Tappy-Abdeckung Deutschlands
  nurNaehe?: boolean;
}) {
  const { dict, locale } = useTranslation();
  const t = dict.statistik;
  const supabase = useMemo(() => createClient(), []);
  const [abdeckung, setAbdeckung] = useState<Abdeckung | null>(null);
  const [naehe, setNaehe] = useState<Naehe>({ status: "aus" });

  const zahl = (x: number, stellen = 0) =>
    x.toLocaleString(locale === "en" ? "en-GB" : "de-DE", {
      minimumFractionDigits: stellen,
      maximumFractionDigits: stellen,
    });

  useEffect(() => {
    if (nurNaehe) return;
    supabase
      .from("kneipen")
      .select("land, bewertungen(rating)")
      .then(({ data }) => {
        const inDeutschland = (data ?? []).filter((k) => k.land && DEUTSCHLAND.has(k.land));
        setAbdeckung({
          eingetragen: inDeutschland.length,
          bewertet: inDeutschland.filter(
            (k) => Array.isArray(k.bewertungen) && k.bewertungen.length > 0
          ).length,
        });
      });
  }, [supabase, nurNaehe]);

  function naeheZaehlen() {
    if (!navigator.geolocation) {
      setNaehe({ status: "fehler" });
      return;
    }
    setNaehe({ status: "laden" });
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const grenzen = {
          south: coords.latitude - KASTEN.lat,
          north: coords.latitude + KASTEN.lat,
          west: coords.longitude - KASTEN.lng,
          east: coords.longitude + KASTEN.lng,
        };
        const [{ data: osm }, { data: tappy }] = await Promise.all([
          supabase
            .from("osm_kneipen")
            .select("kneipentyp, lat, lng")
            .gte("lat", grenzen.south)
            .lte("lat", grenzen.north)
            .gte("lng", grenzen.west)
            .lte("lng", grenzen.east)
            .limit(1000),
          supabase
            .from("kneipen")
            .select("kneipentyp, lat, lng")
            .gte("lat", grenzen.south)
            .lte("lat", grenzen.north)
            .gte("lng", grenzen.west)
            .lte("lng", grenzen.east),
        ]);
        const imKreis = <K extends { lat: number; lng: number }>(liste: K[]) =>
          liste.filter(
            (k) =>
              distanzInMetern(coords.latitude, coords.longitude, k.lat, k.lng) <= NAEHE_RADIUS_M
          );
        const tappyNah = imKreis(tappy ?? []);
        // OSM-Kneipen, die auch bei Tappy stehen, nicht doppelt zählen
        const alle = [...ohneVorhandeneKneipen(imKreis(osm ?? []), tappyNah), ...tappyNah];
        const zaehler = new Map<StatistikTyp, number>();
        for (const k of alle) {
          const typ = (STATISTIK_TYPEN as readonly string[]).includes(k.kneipentyp)
            ? (k.kneipentyp as StatistikTyp)
            : null;
          if (typ) zaehler.set(typ, (zaehler.get(typ) ?? 0) + 1);
        }
        const haeufigster =
          [...zaehler.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
        setNaehe({ status: "fertig", anzahl: alle.length, haeufigster });
      },
      () => setNaehe({ status: "fehler" }),
      { maximumAge: 5 * 60 * 1000, timeout: 10 * 1000 }
    );
  }

  const anteil = abdeckung ? abdeckung.eingetragen / osmGesamt : 0;

  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {!nurNaehe && (
      <div className="bg-bar-800 border border-bar-700 rounded-lg p-4">
        <h2 className="text-sm font-semibold text-brass-400 mb-2">{t.abdeckungTitel}</h2>
        {abdeckung ? (
          <>
            <div className="font-display font-bold text-3xl text-brass-500 tabular-nums">
              {zahl(anteil * 100, anteil > 0 && anteil < 0.01 ? 2 : 1)} %
            </div>
            <div className="text-xs opacity-70 mb-3">{t.abdeckungAnteil}</div>
            <div className="h-2.5 rounded bg-bar-900" aria-hidden="true">
              <div
                className="h-full rounded bg-brass-500"
                style={{ width: `${Math.max(anteil > 0 ? 1 : 0, Math.min(100, anteil * 100))}%` }}
              />
            </div>
            <p className="text-xs opacity-80 mt-3 tabular-nums">
              {zahl(abdeckung.eingetragen)} {t.abdeckungEingetragen}, {zahl(abdeckung.bewertet)}{" "}
              {t.abdeckungBewertet}
            </p>
          </>
        ) : (
          <div className="h-16 opacity-50">…</div>
        )}
      </div>
      )}

      <div className="bg-bar-800 border border-bar-700 rounded-lg p-4">
        <h2 className="text-sm font-semibold text-brass-400 mb-2">{t.naeheTitel}</h2>
        {naehe.status === "fertig" ? (
          <>
            <div className="font-display font-bold text-3xl text-brass-500 tabular-nums">
              {zahl(naehe.anzahl)}
            </div>
            <div className="text-xs opacity-70">{t.naeheErgebnis}</div>
            {naehe.haeufigster && (
              <p className="text-xs mt-3 inline-flex items-center gap-1.5">
                {t.naeheHaeufigster}
                <span
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ background: TYP_FARBEN[naehe.haeufigster] }}
                />
                {dict.optionen.kneipentyp[naehe.haeufigster]}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-xs opacity-80 mb-3">
              {naehe.status === "fehler" ? t.naeheFehler : t.naeheText}
            </p>
            <button
              type="button"
              onClick={naeheZaehlen}
              disabled={naehe.status === "laden"}
              className="bg-brass-500 text-bar-950 font-semibold rounded-full px-4 py-1.5 text-sm hover:bg-brass-400 transition-colors disabled:opacity-50"
            >
              {naehe.status === "laden" ? t.naeheLaden : t.naeheButton}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
