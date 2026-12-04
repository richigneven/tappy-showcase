export type ReverseGeocodeResult = {
  adresse: string | null;
  land: string | null;
  // Kurzform "Straße 12, 50667 Köln" (für Vorbefüllung/Anzeige)
  kurzAdresse: string | null;
  // Für "Neue Kneipen in deiner Stadt/deinem Bundesland"
  stadt: string | null;
  bundesland: string | null;
};

type NominatimAdresse = Record<string, string | undefined>;

function kurzAus(a: NominatimAdresse | undefined): string | null {
  if (!a) return null;
  const strasse = [a.road ?? a.pedestrian ?? a.footway ?? a.square, a.house_number]
    .filter(Boolean)
    .join(" ");
  const ort = [a.postcode, a.city ?? a.town ?? a.village ?? a.municipality ?? a.hamlet]
    .filter(Boolean)
    .join(" ");
  const kurz = [strasse, ort].filter(Boolean).join(", ");
  return kurz || null;
}

// Gemeinsam genutzt von LocationPicker.tsx (Klick/Drag auf der Karte) und
// KneipeForm.tsx (einmalig beim Mount, falls Koordinaten schon vorliegen -
// z.B. aus der OSM-Übernahme, wo der Standort-Akkordeon eingeklappt bleibt
// und die Karte selbst nie gemountet wird).
export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&lat=${lat}&lon=${lng}`
    );
    const data = await res.json();
    return {
      adresse: data?.display_name ?? null,
      land: data?.address?.country ?? null,
      kurzAdresse: kurzAus(data?.address),
      stadt: data?.address?.city ?? data?.address?.town ?? data?.address?.village ?? null,
      bundesland: data?.address?.state ?? null,
    };
  } catch {
    return { adresse: null, land: null, kurzAdresse: null, stadt: null, bundesland: null };
  }
}
