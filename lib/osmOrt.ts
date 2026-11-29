// Ort einer OSM-Kneipe für die Anzeige: In Deutschland steht in "gebiet"
// das Bundesland, die Stadt steckt am Ende der Adresse ("…, 50667 Köln").
export function ortAusOsm(k: {
  land: string | null;
  adresse: string | null;
  gebiet: string | null;
}): string | null {
  if (k.land === "DE") {
    return k.adresse?.split(", ").pop()?.replace(/^\d{5} /, "") || k.gebiet || null;
  }
  return k.gebiet || null;
}
