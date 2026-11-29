"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { kartenLink } from "@/lib/kartenAdresse";
import type { CheckinStimmung } from "@/lib/types";

const MAX_LADEN = 500;
const SEITE = 20;
const ZOOM_KNEIPE = 17;

type Eintrag = {
  id: string;
  zeit: string;
  stimmung: CheckinStimmung | null;
  name: string | null;
  // Tappy-Kneipe -> Detailseite, leeres Glas -> Karte an der Stelle
  href: string | null;
  ort: string; // Schlüssel zum Zählen verschiedener Kneipen
};

// Profil: eigene Check-ins ("Deine Kneipen"), neueste zuerst, einzeln oder
// alle löschbar. Check-ins sind privat (RLS: nur eigene lesbar).
export default function MeineCheckins({ userId }: { userId: string }) {
  const { dict, locale } = useTranslation();
  const t = dict.checkin;
  const supabase = useMemo(() => createClient(), []);
  const [eintraege, setEintraege] = useState<Eintrag[] | null>(null);
  const [fehler, setFehler] = useState(false);
  const [sichtbar, setSichtbar] = useState(SEITE);
  const [alleFragen, setAlleFragen] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from("checkins")
        .select("id, created_at, stimmung, kneipe_id, osm_id, kneipen(id, name)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(MAX_LADEN);
      if (error) {
        setFehler(true);
        return;
      }
      const zeilen = (data ?? []) as unknown as {
        id: string;
        created_at: string;
        stimmung: CheckinStimmung | null;
        kneipe_id: string | null;
        osm_id: string | null;
        kneipen: { id: string; name: string } | null;
      }[];
      // Namen der leeren Gläser aus der OSM-Tabelle nachschlagen
      const osmIds = Array.from(
        new Set(zeilen.filter((z) => !z.kneipen && z.osm_id).map((z) => z.osm_id as string))
      );
      const osm = new Map<string, { name: string; lat: number; lng: number }>();
      if (osmIds.length > 0) {
        const { data: treffer } = await supabase
          .from("osm_kneipen")
          .select("osm_id, name, lat, lng")
          .in("osm_id", osmIds);
        for (const o of treffer ?? []) osm.set(o.osm_id, o);
      }
      setEintraege(
        zeilen.map((z) => {
          const o = z.osm_id ? osm.get(z.osm_id) : undefined;
          return {
            id: z.id,
            zeit: z.created_at,
            stimmung: z.stimmung,
            name: z.kneipen?.name ?? o?.name ?? null,
            href: z.kneipen
              ? `/kneipen/${z.kneipen.id}`
              : o && z.osm_id
                ? kartenLink(o.lat, o.lng, ZOOM_KNEIPE, { osmId: z.osm_id })
                : null,
            ort: z.kneipe_id ?? z.osm_id ?? z.id,
          };
        })
      );
    })();
  }, [supabase, userId]);

  async function loeschen(id: string) {
    setEintraege((e) => e?.filter((x) => x.id !== id) ?? null);
    await supabase.from("checkins").delete().eq("id", id);
  }

  async function alleLoeschen() {
    setAlleFragen(false);
    setEintraege([]);
    await supabase.from("checkins").delete().eq("user_id", userId);
  }

  const datumFormat = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const kneipenAnzahl = eintraege ? new Set(eintraege.map((e) => e.ort)).size : 0;

  return (
    <div className="bg-bar-800 border border-bar-700 rounded-lg p-4">
      <h2 className="text-sm font-semibold text-brass-400 mb-1">{t.profilTitel}</h2>

      {fehler && <p className="text-xs opacity-70">{t.fehlerLaden}</p>}
      {!fehler && eintraege === null && <p className="text-xs opacity-50">…</p>}
      {eintraege?.length === 0 && <p className="text-xs opacity-70">{t.profilLeer}</p>}

      {eintraege && eintraege.length > 0 && (
        <>
          <p className="text-xs opacity-70 mb-3 tabular-nums">
            {eintraege.length} {eintraege.length === 1 ? t.anzahlEinzahl : t.anzahlMehrzahl} ·{" "}
            {kneipenAnzahl} {kneipenAnzahl === 1 ? t.kneipeEinzahl : t.kneipeMehrzahl}
          </p>
          <ul className="flex flex-col divide-y divide-bar-700">
            {eintraege.slice(0, sichtbar).map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  {e.href ? (
                    <Link href={e.href} className="text-sm font-semibold text-brass-400 underline">
                      {e.name ?? t.unbekannteKneipe}
                    </Link>
                  ) : (
                    <span className="text-sm opacity-70">{e.name ?? t.unbekannteKneipe}</span>
                  )}
                  <div className="text-xs opacity-60">
                    {datumFormat.format(new Date(e.zeit))}
                    {e.stimmung && ` · ${t.stimmungen[e.stimmung]}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => loeschen(e.id)}
                  className="text-xs text-cream/60 underline shrink-0"
                >
                  {t.loeschen}
                </button>
              </li>
            ))}
          </ul>
          {eintraege.length > sichtbar && (
            <button
              type="button"
              onClick={() => setSichtbar((s) => s + SEITE)}
              className="text-xs text-brass-500 underline mt-2"
            >
              {t.mehr}
            </button>
          )}
          <div className="mt-4 pt-3 border-t border-bar-700">
            {alleFragen ? (
              <div className="text-xs">
                <p className="mb-2">{t.alleLoeschenFrage}</p>
                <div className="flex gap-3">
                  <button type="button" onClick={alleLoeschen} className="text-warn underline font-semibold">
                    {t.jaLoeschen}
                  </button>
                  <button type="button" onClick={() => setAlleFragen(false)} className="underline opacity-70">
                    {t.abbrechen}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAlleFragen(true)}
                className="text-xs text-cream/60 underline"
              >
                {t.alleLoeschen}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
