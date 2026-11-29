"use client";

import { useEffect, useRef } from "react";
import { Circle, Marker, useMap } from "react-leaflet";
import L from "leaflet";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

// Eigener Standort auf der Karte: blauer Punkt mit hellem Rand und
// halbtransparentem Genauigkeitskreis, dazu der Knopf "Zu mir" oben rechts
// (unten verdeckt ihn die Kneipenliste). MapView holt die Position einmal beim Start, der
// Knopf holt sie frisch. Nichts davon wird gespeichert.

export type Standort = { lat: number; lng: number; genauigkeit: number };

const BLAU = "#2B7FFF";

// Punkt als Marker (nicht als Kreis), damit er über den Gläsern liegt
const punktIcon = L.divIcon({
  html: '<span class="tappy-standort-punkt"></span>',
  className: "",
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});
const ZU_MIR_ZOOM = 16;

// Standort ins obere Viertel der Karte setzen statt in die Mitte - die untere
// Hälfte verdeckt oft die aufgeklappte Kneipenliste.
export function zeigeImOberenTeil(map: L.Map, punkt: [number, number], zoom: number) {
  map.setView(punkt, zoom, { animate: false });
  map.panBy([0, map.getSize().y / 4], { animate: false });
}

export default function EigenerStandort({
  standort,
  onStandort,
}: {
  standort: Standort | null;
  onStandort: (s: Standort) => void;
}) {
  const map = useMap();
  const { dict } = useTranslation();
  const onStandortRef = useRef(onStandort);
  onStandortRef.current = onStandort;

  // Knopf "Zu mir" als Leaflet-Steuerelement
  useEffect(() => {
    if (!navigator.geolocation) return;
    const ZuMir = L.Control.extend({
      onAdd() {
        const knopf = L.DomUtil.create("button", "leaflet-bar tappy-zu-mir");
        knopf.type = "button";
        knopf.title = dict.map.zuMir;
        knopf.setAttribute("aria-label", dict.map.zuMir);
        // Zielkreuz-Symbol
        knopf.innerHTML =
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
        L.DomEvent.disableClickPropagation(knopf);
        knopf.addEventListener("click", () => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const { latitude, longitude, accuracy } = pos.coords;
              onStandortRef.current({ lat: latitude, lng: longitude, genauigkeit: accuracy });
              zeigeImOberenTeil(map, [latitude, longitude], Math.max(map.getZoom(), ZU_MIR_ZOOM));
            },
            () => {
              // Abgelehnt - nichts tun
            },
            { maximumAge: 10 * 1000, timeout: 10 * 1000 }
          );
        });
        return knopf;
      },
    });
    const steuerung = new ZuMir({ position: "topright" });
    map.addControl(steuerung);
    return () => {
      map.removeControl(steuerung);
    };
  }, [map, dict.map.zuMir]);

  if (!standort) return null;
  const mitte: [number, number] = [standort.lat, standort.lng];

  return (
    <>
      <Circle
        center={mitte}
        radius={standort.genauigkeit}
        interactive={false}
        pathOptions={{ color: BLAU, weight: 1, opacity: 0.4, fillColor: BLAU, fillOpacity: 0.15 }}
      />
      <Marker position={mitte} icon={punktIcon} interactive={false} zIndexOffset={3000} />
    </>
  );
}
