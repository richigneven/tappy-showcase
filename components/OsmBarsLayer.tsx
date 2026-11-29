"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Marker, Popup, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import Link from "next/link";
import type { Kneipe } from "@/lib/types";
import type { KneipenZiel } from "@/lib/kartenBounds";
import {
  fetchOsmBarDetails,
  fetchOsmBarPositionsInBounds,
  ohneVorhandeneKneipen,
  osmAnzeigeName,
  type OsmBarDetails,
  type OsmBarPosition,
} from "@/lib/osm";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import GlassMarkerIcon from "@/components/GlassMarkerIcon";
import Bierdeckel from "@/components/Bierdeckel";
import CheckinKnopf from "@/components/CheckinKnopf";
import TappyLadeSymbol from "@/components/TappyLadeSymbol";
import KneipenSprueche from "@/components/KneipenSprueche";

// Ab hier gibt es den Knopf "Kneipen hier laden". Unter Zoomstufe 14 fragt
// die Route nur die eigene Tabelle (grob=1) und lehnt zu dichte Gegenden ab -
// so muss man auf dem Land nicht so nah heran (seit 04.11.2026, vorher 14).
const MIN_ZOOM_FUER_OSM = 11;
const MIN_ZOOM_FEIN = 14;
// So nah springt die Karte zu einem Treffer der Namenssuche
export const ZOOM_BEI_SUCHTREFFER = 17;

// Der geladene Bereich wird über den sichtbaren Ausschnitt hinaus gepuffert
// (in alle Richtungen um 30% erweitert), damit nach kleinen Verschiebungen
// schon Kneipen am Rand stehen.
const LADE_PUFFER = 0.3;

// Wenn die Detail-Abfrage nach dieser Zeit noch nicht fertig ist, bekommt der
// Nutzer einen Ausweg angeboten, statt endlos auf "Details werden geladen" zu starren.
const LANGSAM_TIMEOUT_MS = 5000;

// Rastergröße für die Anfrage-Grenzen: 0,01° sind ca. 1,1 km (Nord-Süd)
// bzw. ca. 0,7 km (Ost-West in Mitteleuropa).
const RASTER_GRAD = 0.01;
const rasterAb = (wert: number) =>
  (Math.floor(wert / RASTER_GRAD) * RASTER_GRAD).toFixed(2);
const rasterAuf = (wert: number) =>
  (Math.ceil(wert / RASTER_GRAD) * RASTER_GRAD).toFixed(2);

// So lange bleibt der Hinweis nach dem Laden sichtbar (oder bis die Karte
// verschoben wird).
const HINWEIS_ANZEIGE_MS = 8000;

type Hinweis = "nurLeereGlaeser" | "keineKneipen" | "alleBeiTappy" | "zuViele";

// Solange der Pin noch nicht angeklickt wurde, kennen wir nur die Position -
// ein generisches leeres Glas reicht, der genaue Kneipentyp kommt erst mit
// den Details.
const osmIconGeneric = L.divIcon({
  html: renderToStaticMarkup(
    <div className="tappy-glass-marker tappy-glass-marker-leer">
      <GlassMarkerIcon art="bier" gefuellt={false} size={22} />
    </div>
  ),
  className: "",
  iconSize: [22, 24],
  iconAnchor: [11, 22],
  popupAnchor: [0, -20],
});

// Erst über die eigene Route (mit Vercel-Zwischenspeicher), und nur wenn die
// scheitert, direkt aus dem Browser bei Overpass fragen. Hintergrund
// (31.10.2026): Von Vercel aus lehnte overpass-api.de jede Anfrage mit
// HTTP 406 ab, die anderen Server waren nicht erreichbar - Anfragen vom
// Gerät des Nutzers kommen von dessen eigener Adresse und werden nicht
// gesperrt.
async function mitAusweichweg<T>(
  ueberRoute: () => Promise<T>,
  direkt: () => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  try {
    return await ueberRoute();
  } catch (err) {
    if (signal?.aborted) throw err;
    return direkt();
  }
}

// Gleiches Glas mit Bierdeckel darunter, solange sein Fenster offen ist
const osmIconAusgewaehlt = L.divIcon({
  html: renderToStaticMarkup(
    <div className="tappy-glass-marker tappy-glass-marker-leer">
      <Bierdeckel />
      <GlassMarkerIcon art="bier" gefuellt={false} size={22} />
    </div>
  ),
  className: "",
  iconSize: [22, 24],
  iconAnchor: [11, 22],
  popupAnchor: [0, -20],
});

type DetailsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "geladen"; data: OsmBarDetails }
  | { status: "fehler" };

// Mit memo exportiert (siehe unten), damit ein offenes Popup nicht in eine
// Endlosschleife gerät: Jedes Neuzeichnen ruft popup.update() auf, das
// verschiebt die Karte (autoPan), die Karte meldet ihren neuen Ausschnitt an
// KartenAnsicht, die zeichnet alles neu - und wieder von vorn. Folge
// (31.10.2026): Antippen der leeren Gläser "tat nichts", die Seite hing.
function OsmBarsLayer({
  vorhandeneKneipen,
  autoLaden = false,
  oeffneOsmId = null,
  sprungZiel = null,
}: {
  vorhandeneKneipen: Kneipe[];
  // Beim Start sofort laden (Sprung von der Statistikseite, ?laden=1)
  autoLaden?: boolean;
  // Nach dem Laden das Fenster dieser Kneipe öffnen (?osm=...)
  oeffneOsmId?: string | null;
  // Treffer aus der Namenssuche: hinspringen, laden, Fenster öffnen
  sprungZiel?: Extract<KneipenZiel, { art: "osm" }> | null;
}) {
  const { dict, locale } = useTranslation();
  const [osmBars, setOsmBars] = useState<OsmBarPosition[]>([]);
  const [details, setDetails] = useState<Record<string, DetailsState>>({});
  const [langsam, setLangsam] = useState<Record<string, boolean>>({});
  const [ladeStatus, setLadeStatus] = useState<"idle" | "loading" | "fehler">(
    "idle"
  );
  const [hinweis, setHinweis] = useState<Hinweis | null>(null);
  // Glas, dessen Fenster gerade offen ist (bekommt den Bierdeckel)
  const [ausgewaehltId, setAusgewaehltId] = useState<string | null>(null);
  // Ab Zoomstufe 14 steht der "Kneipen hier laden"-Button immer da, darunter
  // nur der Hinweis zum Hineinzoomen - so ist immer klar, woran man ist.
  const [zuWeitRaus, setZuWeitRaus] = useState(false);
  const abortRef = useRef<AbortController>();
  const langsamTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const hinweisTimerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const langsamTimer = langsamTimerRef.current;
    return () => {
      Object.values(langsamTimer).forEach(clearTimeout);
      clearTimeout(hinweisTimerRef.current);
    };
  }, []);

  function zeigeHinweis(neuerHinweis: Hinweis | null) {
    clearTimeout(hinweisTimerRef.current);
    setHinweis(neuerHinweis);
    if (neuerHinweis) {
      hinweisTimerRef.current = setTimeout(
        () => setHinweis(null),
        HINWEIS_ANZEIGE_MS
      );
    }
  }

  const map = useMapEvents({
    moveend: () => {
      // Der Hinweis gilt nur für den Ausschnitt, in dem geladen wurde.
      zeigeHinweis(null);

      const zuWeit = map.getZoom() < MIN_ZOOM_FUER_OSM;
      setZuWeitRaus(zuWeit);
      if (zuWeit) {
        abortRef.current?.abort();
        setLadeStatus("idle");
        setOsmBars([]);
      }
    },
  });

  async function ladeOsmBars() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLadeStatus("loading");
    zeigeHinweis(null);
    const sichtbar = map.getBounds();
    const gepuffert = sichtbar.pad(LADE_PUFFER);
    try {
      // Auf ein festes Raster runden (nach außen): Wer ungefähr dieselbe
      // Gegend lädt, erzeugt dieselbe Anfrage-URL - die kommt dann aus dem
      // Vercel-Zwischenspeicher statt erneut von Overpass, das bei vielen
      // Anfragen sperrt (HTTP 429).
      const grenzen = {
        south: rasterAb(gepuffert.getSouth()),
        west: rasterAb(gepuffert.getWest()),
        north: rasterAuf(gepuffert.getNorth()),
        east: rasterAuf(gepuffert.getEast()),
      };
      const grob = map.getZoom() < MIN_ZOOM_FEIN;
      let zuViele = false;
      const ueberRoute = async () => {
        const res = await fetch(
          `/api/osm-bars?${new URLSearchParams({ ...grenzen, ...(grob ? { grob: "1" } : {}) })}`,
          { signal: controller.signal }
        );
        if (!res.ok) throw new Error("Anfrage fehlgeschlagen");
        zuViele = res.headers.get("X-Zu-Viele") === "1";
        return (await res.json()) as OsmBarPosition[];
      };
      // Weit draußen nur die eigene Tabelle, kein Overpass aus dem Browser
      const bars = grob
        ? await ueberRoute()
        : await mitAusweichweg(
            ueberRoute,
            () =>
              fetchOsmBarPositionsInBounds(
                {
                  south: Number(grenzen.south),
                  west: Number(grenzen.west),
                  north: Number(grenzen.north),
                  east: Number(grenzen.east),
                },
                controller.signal
              ),
            controller.signal
          );
      setOsmBars(bars);
      setLadeStatus("idle");
      if (zuViele) {
        zeigeHinweis("zuViele");
        return;
      }

      // Rückmeldung passend zu dem, was jetzt im sichtbaren Ausschnitt steht
      const imBild = (p: { lat: number; lng: number }) =>
        sichtbar.contains([p.lat, p.lng]);
      const leereGlaeser = ohneVorhandeneKneipen(bars, vorhandeneKneipen).filter(
        imBild
      ).length;
      const tappyKneipen = vorhandeneKneipen.filter(imBild).length;
      if (leereGlaeser > 0 && tappyKneipen === 0) {
        zeigeHinweis("nurLeereGlaeser");
      } else if (leereGlaeser === 0 && tappyKneipen === 0) {
        zeigeHinweis("keineKneipen");
      } else if (leereGlaeser === 0) {
        zeigeHinweis("alleBeiTappy");
      }
    } catch {
      // Button bleibt stehen und bietet einen neuen Versuch an
      if (!controller.signal.aborted) setLadeStatus("fehler");
    }
  }

  useEffect(() => {
    const zuWeit = map.getZoom() < MIN_ZOOM_FUER_OSM;
    setZuWeitRaus(zuWeit);
    if (autoLaden && !zuWeit) ladeOsmBars();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fenster einer bestimmten Kneipe öffnen, sobald ihr Glas auf der Karte
  // steht - nur einmal, danach bestimmt wieder der Nutzer
  const markerRefs = useRef<Record<string, L.Marker>>({});
  const geoeffnetRef = useRef(false);
  const [zuOeffnen, setZuOeffnen] = useState<string | null>(oeffneOsmId);
  useEffect(() => {
    if (!zuOeffnen || geoeffnetRef.current) return;
    const marker = markerRefs.current[zuOeffnen];
    if (!marker) return;
    // Einen Moment warten, bis Leaflet das Glas wirklich auf die Karte
    // gesetzt hat - vorher bleibt openPopup() wirkungslos
    const timer = setTimeout(() => {
      geoeffnetRef.current = true;
      marker.openPopup();
      ladeDetails(zuOeffnen);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [osmBars, zuOeffnen]);

  // Treffer aus der Namenssuche: nah heranspringen, die Gläser dort laden
  // und danach (Effekt oben) das Fenster öffnen
  useEffect(() => {
    if (!sprungZiel) return;
    map.closePopup();
    map.setView([sprungZiel.lat, sprungZiel.lng], ZOOM_BEI_SUCHTREFFER, { animate: false });
    geoeffnetRef.current = false;
    setZuOeffnen(sprungZiel.osmId);
    ladeOsmBars();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sprungZiel?.nonce]);

  function ladeDetails(osmId: string, erneutVersuchen = false) {
    // Alles schon aus der eigenen Tabelle da - Overpass nicht bemühen
    if (osmBars.find((b) => b.osmId === osmId)?.vorschau?.vollstaendig) return;
    const bestehend = details[osmId];
    if (!erneutVersuchen && bestehend && bestehend.status !== "fehler") return;

    setDetails((d) => ({ ...d, [osmId]: { status: "loading" } }));
    setLangsam((l) => ({ ...l, [osmId]: false }));

    clearTimeout(langsamTimerRef.current[osmId]);
    langsamTimerRef.current[osmId] = setTimeout(() => {
      setLangsam((l) => ({ ...l, [osmId]: true }));
    }, LANGSAM_TIMEOUT_MS);

    mitAusweichweg(
      async () => {
        const res = await fetch(`/api/osm-bars/${osmId}`);
        if (!res.ok) throw new Error("Anfrage fehlgeschlagen");
        return (await res.json()) as OsmBarDetails;
      },
      () => fetchOsmBarDetails(osmId)
    )
      .then((data) => {
        clearTimeout(langsamTimerRef.current[osmId]);
        setDetails((d) => ({ ...d, [osmId]: { status: "geladen", data } }));
      })
      .catch(() => {
        clearTimeout(langsamTimerRef.current[osmId]);
        setDetails((d) => ({ ...d, [osmId]: { status: "fehler" } }));
      });
  }

  const anzuzeigendeBars = ohneVorhandeneKneipen(osmBars, vorhandeneKneipen);

  return (
    <>
      <div className="absolute inset-x-0 top-[70px] z-[900] flex flex-col items-center gap-2 pointer-events-none">
        {zuWeitRaus ? (
          <p className="rounded-full border border-bar-700 bg-bar-900/60 text-cream/90 px-4 py-2 text-xs shadow-lg">
            {dict.map.osmReinzoomen}
          </p>
        ) : (
          <button
            type="button"
            onClick={ladeOsmBars}
            disabled={ladeStatus === "loading"}
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-bar-700 bg-bar-900/60 text-cream px-4 py-2 text-sm shadow-lg"
          >
            {ladeStatus === "loading" && (
              <TappyLadeSymbol size={18} className="shrink-0" />
            )}
            {ladeStatus === "loading" ? (
              <KneipenSprueche sprueche={dict.map.osmSprueche} />
            ) : ladeStatus === "fehler" ? (
              dict.map.osmLadeFehler
            ) : (
              dict.map.osmHierLaden
            )}
          </button>
        )}
        {!zuWeitRaus && hinweis && (
          <p className="max-w-[90vw] text-center rounded-2xl border border-bar-700 bg-bar-900/60 text-cream/90 px-4 py-2 text-xs shadow-lg">
            {hinweis === "nurLeereGlaeser"
              ? dict.map.osmNurLeereGlaeser
              : hinweis === "zuViele"
                ? dict.map.osmZuViele
                : hinweis === "alleBeiTappy"
                ? dict.map.osmAlleBeiTappy
                : dict.map.osmKeineKneipen}
          </p>
        )}
      </div>
      {anzuzeigendeBars.map((bar) => {
        const zustand = details[bar.osmId] ?? { status: "idle" };
        const ohneDetailsHref = `/kneipen/neu?${new URLSearchParams({
          osmId: bar.osmId,
          osmLat: String(bar.lat),
          osmLng: String(bar.lng),
        }).toString()}`;
        const zeigeFallback =
          zustand.status === "fehler" ||
          (zustand.status === "loading" && langsam[bar.osmId]);
        // Vollständige Details von Overpass, sonst die Vorschau aus der
        // eigenen Tabelle (Name, Adresse, Typ) - dann ist das Popup sofort
        // brauchbar, auch wenn Overpass hakt.
        const daten: OsmBarDetails | null =
          zustand.status === "geladen" ? zustand.data : bar.vorschau ?? null;
        const anzeige = daten ? osmAnzeigeName(daten, locale) : null;

        return (
          <Marker
            key={bar.osmId}
            ref={(m) => {
              if (m) markerRefs.current[bar.osmId] = m;
              else delete markerRefs.current[bar.osmId];
            }}
            position={[bar.lat, bar.lng]}
            icon={
              ausgewaehltId === bar.osmId ? osmIconAusgewaehlt : osmIconGeneric
            }
            zIndexOffset={ausgewaehltId === bar.osmId ? 1000 : 0}
            eventHandlers={{
              click: () => ladeDetails(bar.osmId),
              popupopen: () => setAusgewaehltId(bar.osmId),
              popupclose: () =>
                setAusgewaehltId((id) => (id === bar.osmId ? null : id)),
            }}
          >
            <Popup>
              {daten && anzeige ? (
                <>
                  <div className="font-display font-semibold text-base mb-1">
                    {anzeige.name}
                    {anzeige.original && (
                      <div className="font-sans font-normal text-xs opacity-70">
                        {anzeige.original}
                      </div>
                    )}
                  </div>
                  {daten.adresse && (
                    <div className="text-xs opacity-80 mb-2">
                      {daten.adresse}
                    </div>
                  )}
                  <div className="text-xs mb-2 opacity-70">
                    {dict.map.nochNichtBeiTappy}
                  </div>
                  <Link
                    href={`/kneipen/neu?${new URLSearchParams({
                      // Beide Schreibweisen übernehmen, damit die Kneipe
                      // später unter beiden Namen auffindbar ist
                      osmName: anzeige.original
                        ? `${anzeige.name} (${anzeige.original})`
                        : anzeige.name,
                      osmId: bar.osmId,
                      osmAdresse: daten.adresse,
                      osmLat: String(bar.lat),
                      osmLng: String(bar.lng),
                      osmTyp: daten.kneipentyp,
                      ...(daten.webseite ? { osmWebseite: daten.webseite } : {}),
                      ...(daten.instagram
                        ? { osmInstagram: daten.instagram }
                        : {}),
                      ...(daten.oeffnungszeiten
                        ? {
                            osmOeffnungszeiten: JSON.stringify(
                              daten.oeffnungszeiten
                            ),
                          }
                        : {}),
                    }).toString()}`}
                    className="text-brass-500 underline text-xs"
                  >
                    {dict.map.osmUebernehmen}
                  </Link>
                  <div className="mt-2">
                    <CheckinKnopf osmId={bar.osmId} lat={bar.lat} lng={bar.lng} kompakt />
                  </div>
                </>
              ) : zeigeFallback ? (
                <>
                  <div className="text-xs opacity-80 mb-2">
                    {zustand.status === "fehler"
                      ? dict.map.detailsFehler
                      : dict.map.detailsDauertLaenger}
                  </div>
                  <button
                    type="button"
                    onClick={() => ladeDetails(bar.osmId, true)}
                    className="text-brass-500 underline text-xs block mb-1"
                  >
                    {dict.map.erneutVersuchen}
                  </button>
                  <Link
                    href={ohneDetailsHref}
                    className="text-brass-500 underline text-xs"
                  >
                    {dict.map.ohneDetailsAnlegen}
                  </Link>
                </>
              ) : (
                <div className="text-xs opacity-80">
                  <KneipenSprueche sprueche={dict.map.osmDetailSprueche} />
                </div>
              )}
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

export default memo(OsmBarsLayer);
