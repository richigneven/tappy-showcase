"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { distanzInMetern } from "@/lib/osm";
import { formatiereEntfernung } from "@/lib/vorschlaege";
import { istVorOrt } from "@/lib/checkin";
import type { CheckinStimmung } from "@/lib/types";

const STIMMUNGEN: CheckinStimmung[] = ["ruhig", "gemuetlich", "voll"];
const STANDORT_TIMEOUT_MS = 15_000;

type Zustand =
  | { art: "bereit" }
  | { art: "pruefen" }
  | { art: "zuWeit"; meter: number }
  | { art: "meldung"; text: "standortFehlt" | "zuFrueh" | "fehler" | "anmelden" }
  | { art: "eingecheckt"; id: string }
  | { art: "fertig" };

// "Bin hier 🍺": prüft den Standort (höchstens ~150 m entfernt), speichert
// den Check-in und fragt danach optional "Wie ist es heute?". Der Standort
// selbst wird nicht gespeichert. Die 12-Stunden-Sperre prüft die Datenbank
// (migration_checkins.sql).
export default function CheckinKnopf({
  kneipeId = null,
  osmId = null,
  lat,
  lng,
  kompakt = false,
  onEingecheckt,
}: {
  kneipeId?: string | null;
  osmId?: string | null;
  lat: number;
  lng: number;
  // kleiner Textlink statt Knopf, z. B. im Fenster eines leeren Glases
  kompakt?: boolean;
  onEingecheckt?: () => void;
}) {
  const { dict } = useTranslation();
  const t = dict.checkin;
  const [zustand, setZustand] = useState<Zustand>({ art: "bereit" });

  async function einchecken() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setZustand({ art: "meldung", text: "anmelden" });
      return;
    }
    if (!navigator.geolocation) {
      setZustand({ art: "meldung", text: "standortFehlt" });
      return;
    }
    setZustand({ art: "pruefen" });
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const meter = distanzInMetern(coords.latitude, coords.longitude, lat, lng);
        if (!istVorOrt(meter, coords.accuracy)) {
          setZustand({ art: "zuWeit", meter });
          return;
        }
        const { data, error } = await supabase
          .from("checkins")
          .insert({ user_id: user.id, kneipe_id: kneipeId, osm_id: osmId })
          .select("id")
          .single();
        if (error) {
          setZustand({
            art: "meldung",
            text: error.message.includes("checkin_zu_frueh") ? "zuFrueh" : "fehler",
          });
          return;
        }
        setZustand({ art: "eingecheckt", id: data.id });
        onEingecheckt?.();
      },
      () => setZustand({ art: "meldung", text: "standortFehlt" }),
      { enableHighAccuracy: true, maximumAge: 60_000, timeout: STANDORT_TIMEOUT_MS }
    );
  }

  async function stimmungSpeichern(id: string, stimmung: CheckinStimmung) {
    setZustand({ art: "fertig" });
    await createClient().from("checkins").update({ stimmung }).eq("id", id);
  }

  if (zustand.art === "eingecheckt") {
    return (
      <div className="text-sm">
        <div className="font-semibold text-brass-400 mb-1">{t.eingecheckt}</div>
        <div className="text-xs opacity-80 mb-1.5">{t.frage}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {STIMMUNGEN.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => stimmungSpeichern(zustand.id, s)}
              className="px-2.5 py-1 rounded-full text-xs border border-bar-700 hover:border-brass-500"
            >
              {t.stimmungen[s]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setZustand({ art: "fertig" })}
            className="text-xs opacity-70 underline"
          >
            {t.ueberspringen}
          </button>
        </div>
      </div>
    );
  }

  if (zustand.art === "fertig") {
    return <div className="text-sm text-brass-400">{t.danke}</div>;
  }

  const meldung =
    zustand.art === "zuWeit"
      ? `${t.zuWeitVorne} ${formatiereEntfernung(zustand.meter)} ${t.zuWeitHinten}`
      : zustand.art === "meldung" && zustand.text !== "anmelden"
        ? t[zustand.text]
        : null;

  return (
    <div className={kompakt ? "text-xs" : "text-sm"}>
      {zustand.art === "meldung" && zustand.text === "anmelden" ? (
        <Link href="/login" className="text-brass-500 underline">
          {t.anmelden}
        </Link>
      ) : (
        <button
          type="button"
          onClick={einchecken}
          disabled={zustand.art === "pruefen"}
          className={
            kompakt
              ? "text-brass-500 underline disabled:opacity-50"
              : "inline-flex items-center gap-1.5 bg-brass-500 text-bar-950 font-semibold px-4 py-2 rounded-full hover:bg-brass-400 transition-colors disabled:opacity-50"
          }
        >
          {zustand.art === "pruefen" ? t.pruefen : t.knopf}
        </button>
      )}
      {meldung && <p className="text-xs opacity-80 mt-1.5 max-w-xs">{meldung}</p>}
    </div>
  );
}
