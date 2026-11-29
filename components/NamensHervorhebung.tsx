"use client";

import { memo, useEffect, useState } from "react";
import Link from "next/link";
import { Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { createClient } from "@/lib/supabase/client";
import GlassMarkerIcon from "@/components/GlassMarkerIcon";
import { ortAusOsm } from "@/lib/osmOrt";

// Zeigt alle Kneipen mit einem bestimmten Namen hervorgehoben auf der Karte
// (Aufruf über /?name=...&land=..., z. B. von der Statistikseite). Die
// Positionen kommen live aus der Tabelle osm_kneipen - so klappt es für
// jeden Namen in jedem Land. "The Red Lion" findet auch "Red Lion" (die
// Statistik zählt beide zusammen).

type NamensOrt = { lat: number; lng: number; ort: string | null; osmId: string };

const MAX_TREFFER = 2000;

function schreibweisen(name: string): string[] {
  const ohneThe = name.replace(/^the\s+/i, "");
  return Array.from(new Set([name, ohneThe, `The ${ohneThe}`]));
}

const ZOOM_BEIM_ANTIPPEN = 16;
// Beim Einpassen frei lassen: oben Filterleiste + Hinweis, unten die
// aufklappbare Kneipen-Liste - sonst liegen Gläser darunter
const RAND_OBEN_LINKS: [number, number] = [30, 170];
const RAND_UNTEN_RECHTS: [number, number] = [30, 300];

const hervorgehobenIcon = L.divIcon({
  html: renderToStaticMarkup(
    <div className="tappy-glass-marker tappy-glass-hervorgehoben">
      <GlassMarkerIcon art="bier" gefuellt size={24} />
    </div>
  ),
  className: "",
  iconSize: [24, 26],
  iconAnchor: [12, 24],
  popupAnchor: [0, -22],
});

function NamensHervorhebung({ name, land }: { name: string; land: string | null }) {
  const map = useMap();
  const { dict } = useTranslation();
  const [orte, setOrte] = useState<NamensOrt[] | null>(null);

  useEffect(() => {
    let abgebrochen = false;
    let abfrage = createClient()
      .from("osm_kneipen")
      .select("osm_id, lat, lng, gebiet, adresse, land")
      .in("name", schreibweisen(name))
      .limit(MAX_TREFFER);
    if (land) abfrage = abfrage.eq("land", land);
    abfrage.then(({ data }) => {
      if (abgebrochen) return;
      const gefunden: NamensOrt[] = (data ?? []).map((k) => ({
        lat: k.lat,
        lng: k.lng,
        ort: ortAusOsm(k),
        osmId: k.osm_id,
      }));
      setOrte(gefunden);
      if (gefunden.length > 0) {
        map.fitBounds(
          L.latLngBounds(gefunden.map((o) => [o.lat, o.lng] as [number, number])),
          { paddingTopLeft: RAND_OBEN_LINKS, paddingBottomRight: RAND_UNTEN_RECHTS, maxZoom: 14 }
        );
      }
    });
    return () => {
      abgebrochen = true;
    };
  }, [map, name, land]);

  if (!orte) return null;

  return (
    <>
      <div className="absolute inset-x-0 top-[118px] z-[900] flex justify-center pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-brass-500 bg-bar-900/90 text-cream px-4 py-2 text-sm shadow-lg">
          <span>
            {orte.length} × „{name}“
          </span>
          <Link href="/" className="text-brass-400 underline text-xs">
            {dict.map.hervorhebungBeenden}
          </Link>
        </div>
      </div>
      {orte.map((o) => (
        <Marker key={o.osmId} position={[o.lat, o.lng]} icon={hervorgehobenIcon}>
          <Popup>
            <div className="font-display font-semibold text-base mb-1">{name}</div>
            {o.ort && <div className="text-xs opacity-80 mb-2">{o.ort}</div>}
            <button
              type="button"
              onClick={() => map.setView([o.lat, o.lng], ZOOM_BEIM_ANTIPPEN)}
              className="text-brass-500 underline text-xs"
            >
              {dict.map.hierHinzoomen}
            </button>
          </Popup>
        </Marker>
      ))}
    </>
  );
}

// memo aus demselben Grund wie OsmBarsLayer: Neuzeichnen bei jeder
// Kartenbewegung würde offene Fenster immer wieder ins Bild ziehen
export default memo(NamensHervorhebung);
