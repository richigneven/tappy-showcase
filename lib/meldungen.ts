// Inhalte melden (migration_meldungen.sql). Gemeinsam für Knopf und API.
export const MELDE_ARTEN = ["bewertung", "foto", "kneipe"] as const;
export type MeldeArt = (typeof MELDE_ARTEN)[number];

export const MELDE_GRUENDE = {
  bewertung: ["beleidigend", "spam", "unpassend", "sonstiges"],
  foto: ["unpassend", "beleidigend", "spam", "sonstiges"],
  kneipe: ["geschlossen", "falsche_daten", "doppelt", "unpassend", "sonstiges"],
} as const;
export type MeldeGrund = (typeof MELDE_GRUENDE)[MeldeArt][number];

export const MAX_MELDE_TEXT = 1000;
