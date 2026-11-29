import type { Geschmack, GeschmackMuss, GeschmackRegler, Profile } from "@/lib/types";

export const GESCHMACK_REGLER: GeschmackRegler[] = [
  "getraenk",
  "budget",
  "stimmung",
  "beschaeftigung",
  "szene",
];

export const GESCHMACK_MUSS: GeschmackMuss[] = [
  "rauchfrei",
  "draussen",
  "barrierearm",
  "essen",
  "kartenzahlung",
  "alkoholfrei",
];

export const REGLER_MIN = 1;
export const REGLER_MAX = 5;
// Startwert, solange noch nichts eingestellt ist: genau in der Mitte
export const REGLER_MITTE = 3;

type GeschmackSpalten = Pick<
  Profile,
  | "geschmack_getraenk"
  | "geschmack_budget"
  | "geschmack_stimmung"
  | "geschmack_beschaeftigung"
  | "geschmack_szene"
  | "geschmack_muss"
>;

type ProfilFuerGeschmack = Partial<GeschmackSpalten> &
  Partial<Pick<Profile, "getraenke_vorliebe">>;

// Hat der Nutzer sein Profil schon eingerichtet? Gespeichert wird immer
// alles auf einmal, ein gesetzter Regler reicht also als Zeichen.
export function istGeschmackEingerichtet(
  profil: ProfilFuerGeschmack | null | undefined
): boolean {
  return profil?.geschmack_getraenk != null;
}

export function geschmackAusProfil(
  profil: ProfilFuerGeschmack | null | undefined
): Geschmack {
  const wert = (w: number | null | undefined) => w ?? REGLER_MITTE;
  const geschmack: Geschmack = {
    regler: {
      getraenk: wert(profil?.geschmack_getraenk),
      budget: wert(profil?.geschmack_budget),
      stimmung: wert(profil?.geschmack_stimmung),
      beschaeftigung: wert(profil?.geschmack_beschaeftigung),
      szene: wert(profil?.geschmack_szene),
    },
    muss: (profil?.geschmack_muss ?? []).filter((m): m is GeschmackMuss =>
      GESCHMACK_MUSS.includes(m)
    ),
  };

  // Noch nicht eingerichtet, aber früher eine Getränke-Vorliebe gewählt
  // (gab es bis 31.10.2026 im Profil): als Startwert übernehmen.
  if (!istGeschmackEingerichtet(profil)) {
    switch (profil?.getraenke_vorliebe) {
      case "bier":
        geschmack.regler.getraenk = 1;
        break;
      case "cocktail":
        geschmack.regler.getraenk = 5;
        break;
      case "schnaps":
        geschmack.regler.getraenk = 4;
        break;
      case "alkoholfrei":
        geschmack.muss = [...geschmack.muss, "alkoholfrei"];
        break;
    }
  }

  return geschmack;
}

// Für supabase.from("profiles").update(...)
export function geschmackAlsSpalten(g: Geschmack): GeschmackSpalten {
  return {
    geschmack_getraenk: g.regler.getraenk,
    geschmack_budget: g.regler.budget,
    geschmack_stimmung: g.regler.stimmung,
    geschmack_beschaeftigung: g.regler.beschaeftigung,
    geschmack_szene: g.regler.szene,
    geschmack_muss: g.muss,
  };
}
