import type { Kneipe } from "@/lib/types";

// Entwurf einer neuen Kneipe, wenn beim Absenden niemand angemeldet ist:
// Das Formular legt ihn im Browser ab, nach Anmeldung/Registrierung geht es
// zurück zu /kneipen/neu?entwurf=1 und das Formular ist wieder ausgefüllt.
// Fotos lassen sich nicht ablegen und müssen neu ausgewählt werden.

const SCHLUESSEL = "tappy-kneipe-entwurf";

export type KneipeEntwurf = {
  kneipe: Partial<Kneipe>;
  bewertung: { rating: number; kommentar: string; positiv: string[]; negativ: string[] };
};

// Ziel nach der Anmeldung
export const ENTWURF_WEITER = "/kneipen/neu?entwurf=1";

export function entwurfSpeichern(entwurf: KneipeEntwurf) {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(entwurf));
  } catch {
    // Privater Modus o. Ä. - dann geht der Entwurf eben verloren
  }
}

export function entwurfLaden(): KneipeEntwurf | null {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return roh ? (JSON.parse(roh) as KneipeEntwurf) : null;
  } catch {
    return null;
  }
}

export function entwurfLoeschen() {
  try {
    localStorage.removeItem(SCHLUESSEL);
  } catch {
    // egal
  }
}

// Nur Pfade innerhalb von Tappy als Ziel nach dem Login zulassen
// ("//fremde-seite.de" oder "https://…" wären eine Weiterleitung nach außen)
export function sicheresZiel(roh: string | null): string | null {
  if (!roh || !roh.startsWith("/") || roh.startsWith("//") || roh.startsWith("/\\")) return null;
  return roh;
}
