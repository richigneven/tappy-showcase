// Sprungziele für die Karte über die Adresse, z. B. von der Statistikseite:
//   /?lat=53.55&lng=9.96&zoom=15&laden=1   -> dorthin, Kneipen sofort laden
//   /?...&osm=osm-way-123                  -> zusätzlich dieses Fenster öffnen
//   /?name=Zur%20Linde&land=DE             -> alle Kneipen dieses Namens zeigen
//                                             (land optional, ISO-Ländercode)
// Ungültige Werte werden ignoriert, dann startet die Karte wie gewohnt.

export type KartenAdresse = {
  position: { lat: number; lng: number; zoom: number } | null;
  laden: boolean;
  osmId: string | null;
  name: string | null;
};

const STANDARD_ZOOM = 15;
const OSM_ID_MUSTER = /^osm-(?:(?:way|relation)-)?\d+$/;

type LesbareParameter = { get(name: string): string | null } | null;

export function leseKartenAdresse(p: LesbareParameter): KartenAdresse | null {
  if (!p) return null;
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  const zoom = Number(p.get("zoom") ?? STANDARD_ZOOM);
  const gueltig =
    p.get("lat") !== null &&
    p.get("lng") !== null &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng);
  const osm = p.get("osm");
  const name = p.get("name")?.trim() || null;

  if (!gueltig && !name) return null;
  return {
    position: gueltig
      ? { lat, lng, zoom: Number.isFinite(zoom) ? Math.min(18, Math.max(3, zoom)) : STANDARD_ZOOM }
      : null,
    laden: gueltig && p.get("laden") === "1",
    osmId: osm && OSM_ID_MUSTER.test(osm) ? osm : null,
    name,
  };
}

// Link zur Karte an eine Stelle (für die Statistikseite)
export function kartenLink(
  lat: number,
  lng: number,
  zoom: number,
  optionen: { osmId?: string } = {}
): string {
  const p = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    zoom: String(zoom),
    laden: "1",
  });
  if (optionen.osmId) p.set("osm", optionen.osmId);
  return `/?${p.toString()}`;
}

export function namenLink(name: string, land?: string): string {
  const p = new URLSearchParams({ name });
  if (land) p.set("land", land);
  return `/?${p.toString()}`;
}
