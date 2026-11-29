"use client";

import { memo, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Marker, Popup, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { reverseGeocode } from "@/lib/geocoding";
import GlassMarkerIcon from "@/components/GlassMarkerIcon";

// Langer Druck (Handy) bzw. Rechtsklick (Computer) auf die Karte: an der
// Stelle erscheint ein Glas mit "Hier eine Kneipe anlegen?". Der Link
// öffnet das Formular mit Koordinaten und Adresse vorbefüllt (dieselben
// URL-Parameter wie die Übernahme eines leeren Glases). Leaflet 1.9 macht
// aus einem langen Druck ein "contextmenu"-Ereignis (iOS über tapHold,
// Android über das native Ereignis).

const icon = L.divIcon({
  html: renderToStaticMarkup(
    <div className="tappy-glass-marker tappy-glass-hervorgehoben">
      <GlassMarkerIcon art="bier" gefuellt={false} size={26} />
    </div>
  ),
  className: "",
  iconSize: [26, 28],
  iconAnchor: [13, 26],
  popupAnchor: [0, -24],
});

type Punkt = { lat: number; lng: number; adresse: string | null; sucht: boolean };

function LangerDruckNeueKneipe() {
  const { dict } = useTranslation();
  const t = dict.map;
  const [punkt, setPunkt] = useState<Punkt | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const zaehler = useRef(0);

  useMapEvents({
    contextmenu: (e) => {
      const { lat, lng } = e.latlng;
      const nummer = ++zaehler.current;
      setPunkt({ lat, lng, adresse: null, sucht: true });
      reverseGeocode(lat, lng).then(({ kurzAdresse, adresse }) => {
        // Nur übernehmen, wenn inzwischen kein neuer Punkt gesetzt wurde
        if (nummer !== zaehler.current) return;
        setPunkt((p) => (p ? { ...p, adresse: kurzAdresse ?? adresse, sucht: false } : p));
      });
    },
  });

  // Fenster sofort öffnen, sobald das Glas steht
  useEffect(() => {
    if (!punkt) return;
    const timer = setTimeout(() => markerRef.current?.openPopup(), 50);
    return () => clearTimeout(timer);
  }, [punkt?.lat, punkt?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!punkt) return null;

  const href = `/kneipen/neu?${new URLSearchParams({
    osmLat: punkt.lat.toFixed(6),
    osmLng: punkt.lng.toFixed(6),
    ...(punkt.adresse ? { osmAdresse: punkt.adresse } : {}),
  }).toString()}`;

  return (
    <Marker
      position={[punkt.lat, punkt.lng]}
      icon={icon}
      zIndexOffset={2000}
      ref={markerRef}
      eventHandlers={{ popupclose: () => setPunkt(null) }}
    >
      <Popup>
        <div className="font-display font-semibold text-base mb-1">{t.langerDruckTitel}</div>
        <div className="text-xs opacity-80 mb-2">
          {punkt.sucht ? t.langerDruckSucht : punkt.adresse ?? t.langerDruckOhneAdresse}
        </div>
        <Link href={href} className="text-brass-500 underline text-sm font-semibold">
          {t.langerDruckAnlegen}
        </Link>
      </Popup>
    </Marker>
  );
}

// memo wie bei den anderen Kartenebenen (siehe CLAUDE.md, Popups/Neuzeichnen)
export default memo(LangerDruckNeueKneipe);
