import type { Kneipe } from "@/lib/types";

export type KartenBounds = {
  south: number;
  west: number;
  north: number;
  east: number;
};

// Ziel eines Orts-Sprungs (z.B. Ortssuche in der Suchleiste). `nonce` wird
// bei jeder Auswahl hochgezählt, damit ein erneuter Sprung an dieselbe
// Stelle den useEffect in MapView trotzdem auslöst.
export type OrtZiel = {
  lat: number;
  lng: number;
  bounds?: KartenBounds;
  nonce: number;
};

// Ziel eines Kneipen-Treffers aus der Namenssuche: Karte springt hin und
// öffnet das Fenster der Kneipe (volles Glas per id, leeres per osmId).
export type KneipenZiel =
  | { art: "tappy"; id: string; lat: number; lng: number; nonce: number }
  | { art: "osm"; osmId: string; lat: number; lng: number; nonce: number };

// Dasselbe ohne nonce (Omit<> würde die beiden Fälle vermischen)
export type KneipenZielAuswahl = KneipenZiel extends infer Z
  ? Z extends KneipenZiel
    ? Omit<Z, "nonce">
    : never
  : never;

export function kneipeInBounds(kneipe: Kneipe, bounds: KartenBounds | null): boolean {
  if (!bounds) return true;
  return (
    kneipe.lat >= bounds.south &&
    kneipe.lat <= bounds.north &&
    kneipe.lng >= bounds.west &&
    kneipe.lng <= bounds.east
  );
}
