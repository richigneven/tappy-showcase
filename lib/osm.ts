import type { Kneipentyp, Oeffnungszeiten } from "@/lib/types";
import type { Locale } from "@/lib/i18n/translations";

// Nur Position - reicht, um einen Pin zu setzen. Name/Adresse/Typ kommen erst
// bei Klick per fetchOsmBarDetails, damit der erste Kartenaufbau schlank bleibt.
export type OsmBarPosition = {
  osmId: string;
  lat: number;
  lng: number;
  // Nur bei Treffern aus der eigenen Tabelle osm_kneipen: damit steht im
  // Popup sofort etwas, auch wenn Overpass die Details nicht liefert.
  vorschau?: Pick<OsmBarDetails, "name" | "adresse" | "kneipentyp"> &
    Partial<Pick<OsmBarDetails, "namen" | "webseite" | "instagram" | "oeffnungszeiten">> & {
      // true = der Export enthielt schon alle Details (Öffnungszeiten,
      // Webseite ...) - dann muss das Popup nichts bei Overpass nachladen
      vollstaendig?: boolean;
    };
};

export type OsmBarDetails = {
  // Name in Landessprache/-schrift, so wie er auf dem Schild steht
  name: string;
  // Übersetzte bzw. lateinische Namen aus OSM (name:de, name:en, int_name).
  // Optional, weil zwischengespeicherte Antworten von vorher sie noch nicht haben.
  namen?: Partial<Record<Locale | "int", string>>;
  adresse: string;
  kneipentyp: Kneipentyp;
  webseite?: string;
  instagram?: string;
  oeffnungszeiten?: Oeffnungszeiten;
};

// Mehrere Overpass-Server, die parallel angefragt werden: die Antwortzeiten
// schwanken je nach Auslastung stark (gemessen: 0,4s bis über 40s). Wir
// nehmen deshalb die erste brauchbare Antwort und verwerfen den Rest.
// NICHT wieder aufnehmen: overpass.osm.ch kennt nur Daten aus der Schweiz
// und antwortet überall sonst blitzschnell mit einer leeren Liste - das sah
// wie "keine Kneipen hier" aus, sobald die anderen Server hakten (04.10.2026).
// overpass.kumi.systems antwortete zuletzt gar nicht mehr.
const OVERPASS_URLS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

// Nach dieser Zeit gilt ein einzelner Server als zu langsam. Funktionierende
// Server antworteten meist in unter 1 bis wenigen Sekunden; wer länger
// braucht, liefert in der Praxis nichts mehr. 20 s ließen den Nutzer bei
// einem Totalausfall nur unnötig warten (01.11.2026: overpass-api.de lehnt
// mit 406 ab, maps.mail.ru 504, overpass.private.coffee hängt). Route und
// Browser-Ausweichweg zusammen dauern so im schlimmsten Fall ca. 12 s.
const SERVER_TIMEOUT_MS = 6_000;

// Hat ein Server gültig, aber leer geantwortet ("hier gibt es nichts"),
// warten wir nur noch so lange auf Treffer der anderen
const GNADENFRIST_LEER_MS = 3_000;

// Overpass weist Anfragen ohne erkennbaren Absender ab (HTTP 406/429).
const USER_AGENT = "Tappy/1.0 (+https://tappy-eta.vercel.app)";

// Läuft der Code im Browser (Ausweichweg, siehe OsmBarsLayer)?
const IM_BROWSER = typeof window !== "undefined";

function mapAmenityToKneipentyp(amenity: string | undefined): Kneipentyp {
  switch (amenity) {
    case "pub":
      return "pub";
    case "nightclub":
      return "club";
    case "biergarten":
      return "biergarten";
    default:
      return "bar";
  }
}

function buildAdresse(tags: Record<string, string>): string {
  const teile = [
    [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" "),
    [tags["addr:postcode"], tags["addr:city"]].filter(Boolean).join(" "),
  ].filter(Boolean);
  return teile.join(", ");
}

function buildNamen(tags: Record<string, string>): OsmBarDetails["namen"] {
  const namen: OsmBarDetails["namen"] = {};
  if (tags["name:de"]) namen.de = tags["name:de"];
  if (tags["name:en"]) namen.en = tags["name:en"];
  if (tags["int_name"]) namen.int = tags["int_name"];
  return namen;
}

// Name in der App-Sprache, sonst Englisch, sonst internationaler Name, sonst
// Original. Das Original wird zusätzlich zurückgegeben, wenn es abweicht -
// vor Ort hilft es, das Schild wiederzuerkennen.
export function osmAnzeigeName(
  details: Pick<OsmBarDetails, "name" | "namen">,
  locale: Locale
): { name: string; original?: string } {
  const namen = details.namen ?? {};
  const name = namen[locale] || namen.en || namen.int || details.name;
  return name === details.name ? { name } : { name, original: details.name };
}

function buildWebseite(tags: Record<string, string>): string | undefined {
  return tags["website"] || tags["contact:website"] || undefined;
}

function buildInstagram(tags: Record<string, string>): string | undefined {
  const wert = tags["contact:instagram"] || tags["instagram"];
  if (!wert) return undefined;
  return /^https?:\/\//.test(wert)
    ? wert
    : `https://instagram.com/${wert.replace(/^@/, "")}`;
}

const OSM_TAG_ZU_WOCHENTAG: Record<string, string> = {
  Mo: "montag",
  Tu: "dienstag",
  We: "mittwoch",
  Th: "donnerstag",
  Fr: "freitag",
  Sa: "samstag",
  Su: "sonntag",
};
const OSM_TAG_REIHENFOLGE = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

// Deckt nur die häufigsten, eindeutigen opening_hours-Muster ab (z.B.
// "Mo-Fr 17:00-23:00; Sa,Su 12:00-02:00" oder "24/7"). Bei allem, was von
// diesem einfachen Schema abweicht (Feiertage, mehrere Intervalle pro Tag,
// Kommentare in Klammern, ...), lieber gar nicht vorbefüllen als raten.
export function parseOsmOeffnungszeiten(
  raw: string | undefined
): Oeffnungszeiten | undefined {
  if (!raw) return undefined;
  const wert = raw.trim();
  if (!wert) return undefined;

  if (wert === "24/7") {
    const alleTage: Oeffnungszeiten = {};
    Object.values(OSM_TAG_ZU_WOCHENTAG).forEach((tag) => {
      alleTage[tag as keyof Oeffnungszeiten] = {
        geschlossen: false,
        von: "00:00",
        bis: "23:59",
      };
    });
    return alleTage;
  }

  const ergebnis: Oeffnungszeiten = {};
  const regeln = wert.split(";").map((r) => r.trim()).filter(Boolean);

  for (const regel of regeln) {
    const teile = regel.match(/^([A-Za-z,\-]+)\s+(.+)$/);
    if (!teile) return undefined;
    const [, tagTeil, zeitTeil] = teile;

    const tage: string[] = [];
    for (const token of tagTeil.split(",").map((t) => t.trim())) {
      const bereich = token.match(/^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/);
      if (!bereich) return undefined;
      const startIdx = OSM_TAG_REIHENFOLGE.indexOf(bereich[1]);
      const endIdx = bereich[2]
        ? OSM_TAG_REIHENFOLGE.indexOf(bereich[2])
        : startIdx;
      if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return undefined;
      for (let i = startIdx; i <= endIdx; i++) {
        tage.push(OSM_TAG_ZU_WOCHENTAG[OSM_TAG_REIHENFOLGE[i]]);
      }
    }

    if (/^(off|closed)$/i.test(zeitTeil.trim())) {
      tage.forEach((tag) => {
        ergebnis[tag as keyof Oeffnungszeiten] = { geschlossen: true };
      });
      continue;
    }

    const zeiten = zeitTeil.trim().match(/^(\d{2}:\d{2})-(\d{2}:\d{2})$/);
    if (!zeiten) return undefined;
    const [, von, bis] = zeiten;
    tage.forEach((tag) => {
      ergebnis[tag as keyof Oeffnungszeiten] = { geschlossen: false, von, bis };
    });
  }

  return Object.keys(ergebnis).length > 0 ? ergebnis : undefined;
}

// Fragt alle Overpass-Server parallel an. Ein Server kann mit HTTP 200 aber
// leerem Ergebnis antworten (Drosselung, Replikations-Verzögerung) - so eine
// leere Antwort gewinnt nicht sofort gegen einen langsameren Server mit
// echten Treffern. Erst wenn alle Server fertig sind und keiner Treffer
// hatte - oder nach einer kurzen Gnadenfrist (GNADENFRIST_LEER_MS) -, gilt
// das Ergebnis wirklich als leer.
async function fetchOverpass<T extends unknown[]>(
  query: string,
  parse: (data: { elements?: OverpassElement[] }) => T,
  signal?: AbortSignal
): Promise<T> {
  const controllers = OVERPASS_URLS.map(() => new AbortController());
  const abbrechen = () => controllers.forEach((c) => c.abort());
  signal?.addEventListener("abort", abbrechen);

  const anfragen = OVERPASS_URLS.map(async (url, i) => {
    const server = new URL(url).hostname;
    const start = Date.now();
    let zeitUeberschritten = false;
    const timeout = setTimeout(() => {
      zeitUeberschritten = true;
      controllers[i].abort();
    }, SERVER_TIMEOUT_MS);
    try {
      // POST mit Formular-Daten, wie Overpass es empfiehlt. Im Browser
      // bleibt das eine "einfache" Anfrage ohne CORS-Vorabprüfung - deshalb
      // dort keine eigenen Header setzen (den User-Agent schickt der
      // Browser ohnehin selbst).
      const res = await fetch(url, {
        method: "POST",
        signal: controllers[i].signal,
        body: new URLSearchParams({ data: query }),
        headers: IM_BROWSER
          ? undefined
          : { "User-Agent": USER_AGENT, Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const daten = await res.json();
      // Bei Zeitüberschreitung o. Ä. antwortet Overpass trotzdem mit HTTP 200
      // und leerer Liste, nennt den Grund aber in "remark" - das ist ein
      // Fehler, kein echtes "hier gibt es nichts".
      if (typeof daten.remark === "string" && /error|timed out/i.test(daten.remark)) {
        throw new Error(daten.remark);
      }
      return parse(daten);
    } catch (err) {
      // Jeden Fehler mit Servernamen und Dauer versehen, damit in der
      // Fehlermeldung steht, welcher Server woran gescheitert ist.
      const sekunden = ((Date.now() - start) / 1000).toFixed(1);
      const grund = zeitUeberschritten
        ? "Zeitüberschreitung"
        : err instanceof Error
          ? err.message
          : String(err);
      throw new Error(`${server}: ${grund} (${sekunden} s)`);
    } finally {
      clearTimeout(timeout);
    }
  });

  try {
    return await new Promise<T>((resolve, reject) => {
      let offen = anfragen.length;
      let leeresErgebnis: T | null = null;
      let gnadenfrist: ReturnType<typeof setTimeout> | undefined;
      const fehler: string[] = [];
      const fertig = (ergebnis: T) => {
        clearTimeout(gnadenfrist);
        abbrechen(); // langsamere Server nicht weiter belasten
        resolve(ergebnis);
      };

      anfragen.forEach((anfrage) => {
        anfrage
          .then((ergebnis) => {
            if (ergebnis.length > 0) {
              fertig(ergebnis);
            } else if (leeresErgebnis === null) {
              leeresErgebnis = ergebnis;
              // Den anderen noch kurz Zeit für echte Treffer geben, dann
              // gilt "leer" als Ergebnis (siehe Kommentar oben)
              gnadenfrist = setTimeout(() => fertig(ergebnis), GNADENFRIST_LEER_MS);
            }
          })
          .catch((err) => {
            fehler.push(err instanceof Error ? err.message : String(err));
          })
          .finally(() => {
            offen -= 1;
            if (offen === 0) {
              clearTimeout(gnadenfrist);
              if (leeresErgebnis !== null) resolve(leeresErgebnis);
              else reject(new Error(fehler.join(" | ")));
            }
          });
      });
    });
  } catch (err) {
    if (signal?.aborted) throw new Error("Abgebrochen");
    throw new Error(
      `Alle Overpass-Server fehlgeschlagen. ${err instanceof Error ? err.message : String(err)}`
    );
  } finally {
    signal?.removeEventListener("abort", abbrechen);
  }
}

type OsmTyp = "node" | "way" | "relation";

// Punkte und Flächen haben in OSM getrennte Nummernkreise, deshalb steckt der
// Typ in der osmId. Punkte behalten das alte Format "osm-123", damit bereits
// zwischengespeicherte Antworten und Links weiter funktionieren.
function baueOsmId(typ: OsmTyp, id: number): string {
  return typ === "node" ? `osm-${id}` : `osm-${typ}-${id}`;
}

function zerlegeOsmId(osmId: string): { typ: OsmTyp; id: string } {
  const treffer = osmId.match(/^osm-(?:(way|relation)-)?(\d+)$/);
  if (!treffer) throw new Error("Ungültige OSM-ID");
  return { typ: (treffer[1] as OsmTyp | undefined) ?? "node", id: treffer[2] };
}

// Ist eine Kneipe in OSM doppelt erfasst (als Punkt und als Fläche), stehen
// beide Treffer praktisch aufeinander - dann nur einen behalten, bevorzugt
// den Punkt.
const OSM_DUPLIKAT_RADIUS_METER = 10;

// Nur Positionen holen (kein "out body") - der Pin muss schnell stehen,
// Name/Adresse braucht es erst, wenn jemand draufklickt.
// Punkte (node) UND Flächen (way) abfragen - Biergärten und größere Läden
// sind in OSM oft nur als Gebäude-/Grundstücksumriss erfasst und fehlten
// früher komplett. "out center" liefert für Flächen den Mittelpunkt, dort
// steht dann das Glas. Bewusst NICHT "nwr": Relationen mitzusuchen machte die
// Abfrage 20x langsamer (gemessen 9,4 s statt 0,4 s), bei kaum Mehrwert.
export async function fetchOsmBarPositionsInBounds(
  bounds: { south: number; west: number; north: number; east: number },
  signal?: AbortSignal
): Promise<OsmBarPosition[]> {
  const filter = `["amenity"~"^(bar|pub|nightclub|biergarten)$"]["name"](${bounds.south},${bounds.west},${bounds.north},${bounds.east})`;
  const query = `[out:json][timeout:10];(node${filter};way${filter};);out skel center qt;`;

  return fetchOverpass(
    query,
    (data) => {
      const positionen: OsmBarPosition[] = [];
      const elemente = [...(data.elements ?? [])].sort(
        (a, b) => Number(a.type !== "node") - Number(b.type !== "node")
      );
      for (const el of elemente) {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        if (lat === undefined || lng === undefined) continue;
        const doppelt = positionen.some(
          (p) => distanzInMetern(p.lat, p.lng, lat, lng) < OSM_DUPLIKAT_RADIUS_METER
        );
        if (doppelt) continue;
        positionen.push({ osmId: baueOsmId(el.type ?? "node", el.id), lat, lng });
      }
      return positionen;
    },
    signal
  );
}

// Details für genau eine Kneipe - wird erst beim Anklicken des Pins geholt.
export async function fetchOsmBarDetails(
  osmId: string,
  signal?: AbortSignal
): Promise<OsmBarDetails> {
  // zerlegeOsmId prüft das Format streng (nur Ziffern) - die ID landet
  // direkt in der Overpass-Abfrage.
  const { typ, id } = zerlegeOsmId(osmId);
  const query = `[out:json][timeout:10];${typ}(${id});out body center qt;`;

  const elements = await fetchOverpass(query, (data) => data.elements ?? [], signal);
  const el = elements[0];
  if (!el?.tags?.name) {
    throw new Error("Kneipe nicht gefunden");
  }
  return {
    name: el.tags.name,
    namen: buildNamen(el.tags),
    adresse: buildAdresse(el.tags),
    kneipentyp: mapAmenityToKneipentyp(el.tags.amenity),
    webseite: buildWebseite(el.tags),
    instagram: buildInstagram(el.tags),
    oeffnungszeiten: parseOsmOeffnungszeiten(el.tags["opening_hours"]),
  };
}

type OverpassElement = {
  type?: OsmTyp;
  id: number;
  // nur bei Punkten
  lat?: number;
  lon?: number;
  // nur bei Flächen (durch "out center")
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

// Haversine-Distanz in Metern
export function distanzInMetern(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Filtert OSM-Treffer heraus, die schon als echte Tappy-Kneipe existieren:
// über die gespeicherte OSM-ID (seit 01.11.2026) oder - für ältere bzw.
// manuell angelegte Kneipen - über praktisch denselben Punkt. Aus OSM
// angelegte Kneipen übernehmen dessen Koordinaten exakt; der frühere Radius
// von 40 m hat in Kneipenstraßen auch die Nachbarkneipen verschluckt.
export function ohneVorhandeneKneipen<
  B extends { lat: number; lng: number; osmId?: string; osm_id?: string },
  T extends { lat: number; lng: number; osm_id?: string | null }
>(osmBars: B[], vorhandeneKneipen: T[], schwelleMeter = 10): B[] {
  const vorhandeneIds = new Set(
    vorhandeneKneipen.map((k) => k.osm_id).filter((id): id is string => !!id)
  );
  return osmBars.filter((bar) => {
    const id = bar.osmId ?? bar.osm_id;
    if (id && vorhandeneIds.has(id)) return false;
    return !vorhandeneKneipen.some(
      (k) => distanzInMetern(bar.lat, bar.lng, k.lat, k.lng) < schwelleMeter
    );
  });
}
