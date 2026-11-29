// Merkt sich im Browser (localStorage), welche Vorschläge wann gezeigt
// wurden - auch ohne Daumen. So rutschen sie beim nächsten Besuch nach
// hinten (siehe KUERZLICH_GEZEIGT_TAGE in lib/vorschlaege.ts). Bewusst
// nicht in der Datenbank: reine Abwechslung, keine Geschmacksinformation.
import { KUERZLICH_GEZEIGT_TAGE } from "@/lib/vorschlaege";

const SCHLUESSEL = "tappy_vorschlaege_gezeigt";
const MS_PRO_TAG = 24 * 60 * 60 * 1000;

function lesen(): Record<string, number> {
  try {
    const roh = window.localStorage.getItem(SCHLUESSEL);
    const daten = roh ? JSON.parse(roh) : {};
    return daten && typeof daten === "object" ? daten : {};
  } catch {
    // Kein Zugriff (privater Modus o. Ä.) - dann eben ohne Gedächtnis
    return {};
  }
}

// Schlüssel -> vor wie vielen Tagen zuletzt gezeigt
export function zuletztGezeigtLaden(): Map<string, number> {
  const jetzt = Date.now();
  const ergebnis = new Map<string, number>();
  for (const [schluessel, zeit] of Object.entries(lesen())) {
    if (typeof zeit !== "number") continue;
    const tage = (jetzt - zeit) / MS_PRO_TAG;
    if (tage < KUERZLICH_GEZEIGT_TAGE) ergebnis.set(schluessel, tage);
  }
  return ergebnis;
}

export function alsGezeigtMerken(schluessel: string): void {
  const jetzt = Date.now();
  const daten = lesen();
  daten[schluessel] = jetzt;
  // Abgelaufene Einträge aufräumen, damit der Speicher nicht wächst
  for (const [s, zeit] of Object.entries(daten)) {
    if (typeof zeit !== "number" || jetzt - zeit > KUERZLICH_GEZEIGT_TAGE * MS_PRO_TAG) {
      delete daten[s];
    }
  }
  try {
    window.localStorage.setItem(SCHLUESSEL, JSON.stringify(daten));
  } catch {
    // Speicher voll oder gesperrt - nicht schlimm
  }
}
