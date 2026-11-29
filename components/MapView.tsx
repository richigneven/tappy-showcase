"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import L from "leaflet";
import Link from "next/link";
import { renderToStaticMarkup } from "react-dom/server";
import type { Kneipe } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import BeerMugIcon from "@/components/BeerMugIcon";
import OsmBarsLayer, { ZOOM_BEI_SUCHTREFFER } from "@/components/OsmBarsLayer";
import GlassMarkerIcon, {
  glasArtFuerKneipentyp,
} from "@/components/GlassMarkerIcon";
import type { KartenBounds, KneipenZiel, OrtZiel } from "@/lib/kartenBounds";
import { berechneOeffnungsstatus } from "@/lib/oeffnungszeiten";
import UhrUnbekanntIcon from "@/components/UhrUnbekanntIcon";
import Bierdeckel from "@/components/Bierdeckel";
import NamensHervorhebung from "@/components/NamensHervorhebung";
import LangerDruckNeueKneipe from "@/components/LangerDruckNeueKneipe";
import EigenerStandort, { zeigeImOberenTeil, type Standort } from "@/components/EigenerStandort";
import { leseKartenAdresse } from "@/lib/kartenAdresse";

// Fallback, falls Geolocation fehlschlägt, abgelehnt wird oder nicht verfügbar ist
const DEFAULT_CENTER: [number, number] = [52.52, 13.405];
const STANDORT_ZOOM = 14;

// Zentriert die Karte einmalig auf den Nutzerstandort, sobald er bekannt ist -
// kämpft danach nicht mehr gegen manuelles Verschieben/Zoomen der Karte.
function StandortZentrieren({
  position,
}: {
  position: [number, number] | null;
}) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      zeigeImOberenTeil(map, position, STANDORT_ZOOM);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [position?.[0], position?.[1]]);
  return null;
}

// Springt zu einem per Ortssuche gefundenen Ort. `nonce` statt nur
// lat/lng in den Deps, damit ein zweiter Sprung an dieselbe Stelle
// (identische Koordinaten) den Effekt trotzdem erneut auslöst.
function SpringeZuOrt({ ziel }: { ziel: OrtZiel | null }) {
  const map = useMap();
  useEffect(() => {
    if (!ziel) return;
    if (ziel.bounds) {
      map.fitBounds([
        [ziel.bounds.south, ziel.bounds.west],
        [ziel.bounds.north, ziel.bounds.east],
      ]);
    } else {
      map.setView([ziel.lat, ziel.lng], STANDORT_ZOOM);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ziel?.nonce]);
  return null;
}

// Springt zu einer eingetragenen Kneipe aus der Namenssuche und öffnet ihr
// Fenster (leere Gläser erledigt OsmBarsLayer selbst)
function SpringeZuKneipe({
  ziel,
  marker,
}: {
  ziel: KneipenZiel | null;
  marker: React.MutableRefObject<Record<string, L.Marker>>;
}) {
  const map = useMap();
  useEffect(() => {
    if (!ziel || ziel.art !== "tappy") return;
    map.closePopup();
    map.setView([ziel.lat, ziel.lng], ZOOM_BEI_SUCHTREFFER, { animate: false });
    // Einen Moment warten, bis das Glas nach dem Sprung gezeichnet ist
    const timer = setTimeout(() => marker.current[ziel.id]?.openPopup(), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ziel?.nonce]);
  return null;
}

function BoundsWatcher({
  onBoundsChange,
}: {
  onBoundsChange: (bounds: KartenBounds) => void;
}) {
  const melden = (map: L.Map) => {
    const b = map.getBounds();
    onBoundsChange({
      south: b.getSouth(),
      west: b.getWest(),
      north: b.getNorth(),
      east: b.getEast(),
    });
  };

  const map = useMapEvents({
    moveend: () => melden(map),
    zoomend: () => melden(map),
  });

  useEffect(() => {
    melden(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

// Solange sich ein Fenster gerade öffnet, darf Leaflet die Karte so
// verschieben, dass es ganz zu sehen ist. Danach nicht mehr - sonst zieht
// jedes Neuzeichnen des Fensters die Karte wieder zurück, während man
// woanders hinschiebt.
const AUTOPAN_NACH_OEFFNEN_MS = 700;

// Regelt für alle Fenster auf der Karte:
// - Karte nur beim Öffnen zum Fenster schieben, nicht danach.
// - Fenster schließen, sobald sein Glas aus dem sichtbaren Ausschnitt
//   verschwunden ist.
function PopupVerhalten() {
  const map = useMap();

  useEffect(() => {
    let offen: L.Popup | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const autoPanAus = () => {
      clearTimeout(timer);
      if (offen) offen.options.autoPan = false;
    };
    const beiOeffnen = (e: L.PopupEvent) => {
      offen = e.popup;
      e.popup.options.autoPan = true;
      clearTimeout(timer);
      timer = setTimeout(autoPanAus, AUTOPAN_NACH_OEFFNEN_MS);
    };
    const beiSchliessen = (e: L.PopupEvent) => {
      // Fürs nächste Öffnen wieder erlauben
      e.popup.options.autoPan = true;
      if (offen === e.popup) {
        offen = null;
        clearTimeout(timer);
      }
    };
    const beiBewegung = () => {
      if (!offen) return;
      const position = offen.getLatLng();
      if (position && !map.getBounds().contains(position)) {
        map.closePopup(offen);
      }
    };

    map.on({
      popupopen: beiOeffnen,
      popupclose: beiSchliessen,
      // Schiebt der Nutzer selbst, gilt das Öffnen als abgeschlossen
      dragstart: autoPanAus,
      zoomstart: autoPanAus,
      moveend: beiBewegung,
    } as L.LeafletEventHandlerFnMap);
    return () => {
      clearTimeout(timer);
      map.off({
        popupopen: beiOeffnen,
        popupclose: beiSchliessen,
        dragstart: autoPanAus,
        zoomstart: autoPanAus,
        moveend: beiBewegung,
      } as L.LeafletEventHandlerFnMap);
    };
  }, [map]);

  return null;
}

function tappyIcon(
  kneipe: Kneipe,
  ausgeblendet: boolean,
  zeitenUnbekannt: boolean,
  ausgewaehlt: boolean
) {
  const html = renderToStaticMarkup(
    <div
      className={`tappy-glass-marker${
        ausgeblendet ? " tappy-glass-marker-gefiltert" : ""
      }`}
    >
      {ausgewaehlt && <Bierdeckel />}
      <GlassMarkerIcon
        art={glasArtFuerKneipentyp(kneipe.kneipentyp)}
        gefuellt
        size={30}
      />
      {zeitenUnbekannt && (
        <span className="tappy-glass-uhr">
          <UhrUnbekanntIcon size={13} />
        </span>
      )}
      {kneipe.anzahl_bewertungen ? (
        <span className="tappy-glass-rating">
          {kneipe.durchschnitts_rating?.toFixed(1)}
        </span>
      ) : null}
    </div>
  );
  return L.divIcon({
    html,
    className: "",
    iconSize: [30, 33],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
  });
}

export default function MapView({
  kneipen,
  gefilterteKneipen,
  onBoundsChange,
  ortZiel,
  kneipenZiel = null,
}: {
  kneipen: Kneipe[];
  gefilterteKneipen?: Kneipe[];
  onBoundsChange?: (bounds: KartenBounds) => void;
  ortZiel?: OrtZiel | null;
  kneipenZiel?: KneipenZiel | null;
}) {
  const { dict } = useTranslation();
  const tappyMarker = useRef<Record<string, L.Marker>>({});
  // Sprungziel aus der Adresse (z. B. von der Statistikseite), einmal beim
  // Öffnen gelesen - danach bestimmt der Nutzer, wo die Karte steht
  const suchParameter = useSearchParams();
  const [adresse] = useState(() => leseKartenAdresse(suchParameter));
  const hervorgehobenerName = suchParameter?.get("name")?.trim() || null;
  const hervorgehobenesLand = suchParameter?.get("land")?.trim().toUpperCase() || null;
  // Eigener Standort (blauer Punkt): beim Start geholt, "Zu mir" holt ihn neu
  const [standort, setStandort] = useState<Standort | null>(null);
  // Zentriert die Karte einmal beim Start
  const [startPosition, setStartPosition] = useState<[number, number] | null>(null);
  const [jetzt] = useState(() => new Date());
  // Kneipe, deren Fenster gerade offen ist (bekommt den Bierdeckel)
  const [ausgewaehltId, setAusgewaehltId] = useState<string | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setStandort({ lat: latitude, lng: longitude, genauigkeit: accuracy });
        // Mit Sprungziel (z. B. von der Statistik) nicht zum Standort springen
        if (!adresse?.position && !adresse?.name) setStartPosition([latitude, longitude]);
      },
      () => {
        // Abgelehnt oder fehlgeschlagen - kein Punkt, Karte bleibt, wo sie ist
      },
      { maximumAge: 5 * 60 * 1000, timeout: 10 * 1000 }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <MapContainer
      center={adresse?.position ? [adresse.position.lat, adresse.position.lng] : DEFAULT_CENTER}
      zoom={adresse?.position?.zoom ?? 13}
      scrollWheelZoom
      zoomControl={!onBoundsChange}
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <StandortZentrieren position={startPosition} />
      <PopupVerhalten />
      <SpringeZuOrt ziel={ortZiel ?? null} />
      <SpringeZuKneipe ziel={kneipenZiel} marker={tappyMarker} />
      {onBoundsChange && (
        <>
          {/* Zoom-Control nach unten rechts, weil oben jetzt die Suchleiste liegt */}
          <ZoomControl position="bottomright" />
          <EigenerStandort standort={standort} onStandort={setStandort} />
          <BoundsWatcher onBoundsChange={onBoundsChange} />
          {/* Langer Druck / Rechtsklick: hier eine Kneipe anlegen */}
          <LangerDruckNeueKneipe />
        </>
      )}
      <OsmBarsLayer
        vorhandeneKneipen={kneipen}
        autoLaden={!!adresse?.laden}
        oeffneOsmId={adresse?.osmId ?? null}
        sprungZiel={kneipenZiel?.art === "osm" ? kneipenZiel : null}
      />
      {/* Name laufend aus der Adresse lesen, damit "Beenden" (Link auf /)
          die Hervorhebung auch ohne Neuladen der Karte entfernt */}
      {hervorgehobenerName && (
        <NamensHervorhebung name={hervorgehobenerName} land={hervorgehobenesLand} />
      )}
      {kneipen.map((kneipe) => (
        <Marker
          key={kneipe.id}
          ref={(m) => {
            if (m) tappyMarker.current[kneipe.id] = m;
            else delete tappyMarker.current[kneipe.id];
          }}
          position={[kneipe.lat, kneipe.lng]}
          icon={tappyIcon(
            kneipe,
            !!gefilterteKneipen && !gefilterteKneipen.includes(kneipe),
            berechneOeffnungsstatus(kneipe.oeffnungszeiten, jetzt).unbekannt,
            ausgewaehltId === kneipe.id
          )}
          // Ausgewähltes Glas liegt über den Nachbarn
          zIndexOffset={ausgewaehltId === kneipe.id ? 1000 : 0}
          eventHandlers={{
            popupopen: () => setAusgewaehltId(kneipe.id),
            popupclose: () =>
              setAusgewaehltId((id) => (id === kneipe.id ? null : id)),
          }}
        >
          <Popup>
            <div className="font-display font-semibold text-base mb-1">
              {kneipe.name}
            </div>
            {kneipe.adresse && (
              <div className="text-xs opacity-80 mb-2">{kneipe.adresse}</div>
            )}
            <div className="text-xs mb-2 flex items-center gap-1.5">
              {kneipe.anzahl_bewertungen ? (
                <>
                  <BeerMugIcon gefuellt size={14} />
                  {kneipe.durchschnitts_rating?.toFixed(1)} (
                  {kneipe.anzahl_bewertungen})
                </>
              ) : (
                dict.map.keineBewertungen
              )}
            </div>
            <Link
              href={`/kneipen/${kneipe.id}`}
              className="text-brass-500 underline text-xs"
            >
              {dict.map.detailsAnsehen}
            </Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
