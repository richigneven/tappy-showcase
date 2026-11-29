import type {
  GeschmackMuss,
  Kneipe,
  KneipenAchsen,
  Kneipentyp,
  Oeffnungszeiten,
} from "@/lib/types";
import { alleKneipentypen } from "@/lib/kneipentypen";

// Ordnet eine Kneipe auf denselben Achsen ein wie das Geschmacksprofil
// (je 1-5, siehe GeschmackRegler) - berechnet aus den vorhandenen Daten,
// niemand muss dafür etwas eintragen. Für OSM-Kneipen ist nur der Typ
// bekannt, dann bleiben manche Achsen null (= unbekannt).
// Die Achsen richten sich nach dem Haupttyp; Ja/Nein-Merkmale (draußen,
// alkoholfrei, Etiketten) zählen für jeden der Typen einer Kneipe.

// Alles außer dem Typ ist optional: So passen auch OSM-Kneipen hinein.
export type KneipeFuerKlassifizierung = Pick<Kneipe, "kneipentyp"> &
  Partial<Omit<Kneipe, "kneipentyp">>;

// Pro Kneipentyp: [Getränk, Stimmung, Szene] - 1 = Bier/gemütlich/
// Tradition ... 5 = Cocktail & Wein/Party/Szene
const TYP_WERTE: Record<Kneipentyp, [number, number, number]> = {
  pub: [1.5, 2, 1.5],
  brauereigaststaette: [1, 2, 1],
  biergarten: [1, 2, 2],
  sportsbar: [1.5, 3.5, 2],
  bar: [3, 3, 3],
  weinbar: [5, 1.5, 3],
  cocktailbar: [5, 3, 4],
  rooftop_bar: [4.5, 3, 5],
  club: [4, 5, 4],
  shisha_lounge: [4, 3, 4],
  alkoholfreie_bar: [3, 2, 4],
  // Späti, Park, Bierwagen: meist Bier, entspannt, mittlere Szene
  anderer_trinkspot: [2, 2.5, 3],
};

const runde = (wert: number) => Math.round(wert * 10) / 10;
const begrenze = (wert: number) => Math.min(5, Math.max(1, wert));
const mittel = (werte: number[]) => werte.reduce((a, b) => a + b, 0) / werte.length;

// Spätester Schluss über alle Tage in Minuten nach Mitternacht des
// Öffnungstages (02:00 nach Mitternacht = 26 * 60). null = unbekannt.
function spaetesterSchluss(oz: Oeffnungszeiten | null | undefined): number | null {
  if (!oz) return null;
  let spaetester: number | null = null;
  for (const tag of Object.values(oz)) {
    if (!tag || tag.geschlossen || !tag.von || !tag.bis) continue;
    const [vh, vm] = tag.von.split(":").map(Number);
    const [bh, bm] = tag.bis.split(":").map(Number);
    if ([vh, vm, bh, bm].some(Number.isNaN)) continue;
    let bis = bh * 60 + bm;
    if (bis <= vh * 60 + vm) bis += 24 * 60; // über Mitternacht
    if (spaetester === null || bis > spaetester) spaetester = bis;
  }
  return spaetester;
}

// Ab dieser Uhrzeit (Folgetag) gilt eine Kneipe als "Spätschicht"
const SPAETSCHICHT_AB = (24 + 2) * 60;

// Ein Bierpreis in Euro (bzw. grob umgerechnet) auf die Budget-Achse
function budgetAusBierpreis(k: KneipeFuerKlassifizierung): number | null {
  const betrag = k.preis_0_5l_gezapft_betrag;
  if (betrag == null) return null;
  const kurs = { EUR: 1, USD: 0.92, GBP: 1.17, CHF: 1.05 }[
    k.preis_0_5l_gezapft_waehrung ?? "EUR"
  ];
  const euro = betrag * (kurs ?? 1);
  if (euro < 3.5) return 1;
  if (euro < 4.5) return 2;
  if (euro < 5.5) return 3;
  if (euro < 6.5) return 4;
  return 5;
}

export function kneipenAchsen(k: KneipeFuerKlassifizierung): KneipenAchsen {
  const [typGetraenk, typStimmung, typSzene] = TYP_WERTE[k.kneipentyp] ?? [3, 3, 3];
  const getraenke = k.getraenkearten ?? [];
  const unterhaltung = k.entertainment_vorhanden ? k.entertainment_optionen ?? [] : [];
  // Eingetragene Tappy-Kneipe (hat eine ID) oder nur OSM-Typ?
  const voll = k.id != null;
  const hat = (t: Kneipentyp) => alleKneipentypen(k).includes(t);

  // Getränk: Typ, verschoben durch das Angebot
  let getraenk = typGetraenk;
  if (getraenke.length > 0) {
    const bier = getraenke.some((g) => g === "gezapftes_bier" || g === "flaschenbier");
    const edel = getraenke.some((g) => g === "cocktails" || g === "wein");
    if (bier && !edel) getraenk -= 1;
    if (edel && !bier) getraenk += 1;
  }

  // Budget: Preisklasse und Bierpreis
  const budgetWerte: number[] = [];
  if (k.preisklasse) budgetWerte.push({ $: 1.5, $$: 3, $$$: 4.5 }[k.preisklasse]);
  const ausPreis = budgetAusBierpreis(k);
  if (ausPreis != null) budgetWerte.push(ausPreis);
  const budget = budgetWerte.length > 0 ? mittel(budgetWerte) : null;

  // Stimmung: Typ, lange Öffnungszeiten und Live-Musik heben sie
  let stimmung = typStimmung;
  const schluss = spaetesterSchluss(k.oeffnungszeiten);
  if (schluss != null && schluss >= SPAETSCHICHT_AB) stimmung += 1;
  if (unterhaltung.includes("live_musik")) stimmung += 0.5;

  // Beschäftigung: wie viel es zu tun gibt. Ohne eingetragene Daten nur
  // für eindeutige Typen schätzbar.
  let beschaeftigung: number | null = null;
  if (voll) {
    const anzahl = unterhaltung.length;
    beschaeftigung = anzahl === 0 ? 1 : anzahl === 1 ? 3 : anzahl === 2 ? 4 : 5;
    if (hat("sportsbar") || hat("club")) {
      beschaeftigung = Math.max(beschaeftigung, 4);
    }
  } else if (hat("club") || hat("sportsbar")) {
    beschaeftigung = 4;
  }

  return {
    getraenk: runde(begrenze(getraenk)),
    budget: budget == null ? null : runde(begrenze(budget)),
    stimmung: runde(begrenze(stimmung)),
    beschaeftigung,
    szene: runde(begrenze(typSzene)),
  };
}

// Erfüllt die Kneipe ein Muss-Kriterium? null = unbekannt (z. B. OSM-Kneipe
// oder Feld nie ausgefüllt) - zählt dann nicht als Ausschluss.
export function erfuelltMuss(
  k: KneipeFuerKlassifizierung,
  muss: GeschmackMuss
): boolean | null {
  const voll = k.id != null;
  const hat = (t: Kneipentyp) => alleKneipentypen(k).includes(t);
  switch (muss) {
    case "rauchfrei":
      if (!k.rauchpolitik || k.rauchpolitik === "unbekannt") return null;
      return k.rauchpolitik !== "erlaubt";
    case "draussen":
      if (hat("biergarten") || hat("rooftop_bar")) return true;
      return voll ? (k.annehmlichkeiten ?? []).includes("sitzplaetze_draussen") : null;
    case "barrierearm":
      return voll ? (k.annehmlichkeiten ?? []).includes("barrierearm") : null;
    case "essen":
      return voll ? !!k.snacks_vorhanden : null;
    case "kartenzahlung":
      if (!voll || (k.zahlungsoptionen ?? []).length === 0) return null;
      return (k.zahlungsoptionen ?? []).some((z) => z !== "bargeld");
    case "alkoholfrei":
      if (hat("alkoholfreie_bar")) return true;
      if (!voll || (k.getraenkearten ?? []).length === 0) return null;
      return (k.getraenkearten ?? []).some((g) => g === "alkoholfrei" || g === "mocktails");
  }
}

// Verständliche Charakter-Etiketten (Texte in translations.ts unter
// "etiketten"). Reihenfolge = Wichtigkeit, angezeigt werden die ersten paar.
export type Etikett =
  | "eckkneipe"
  | "spielhoelle"
  | "spaetschicht"
  | "cocktailAbend"
  | "weinkenner"
  | "biergartenWetter"
  | "fussballAbend"
  | "liveMusik"
  | "szeneLaden"
  | "schnaeppchen"
  | "rauchfrei";

export function kneipenEtiketten(k: KneipeFuerKlassifizierung): Etikett[] {
  const achsen = kneipenAchsen(k);
  const hat = (t: Kneipentyp) => alleKneipentypen(k).includes(t);
  const unterhaltung = k.entertainment_vorhanden ? k.entertainment_optionen ?? [] : [];
  const getraenke = k.getraenkearten ?? [];
  const spiele = unterhaltung.filter(
    (u) => u === "dart" || u === "kicker" || u === "billard"
  ).length;
  const schluss = spaetesterSchluss(k.oeffnungszeiten);
  const etiketten: Etikett[] = [];

  if (
    (hat("pub") || hat("brauereigaststaette")) &&
    (achsen.budget == null || achsen.budget <= 2)
  ) {
    etiketten.push("eckkneipe");
  }
  if (spiele >= 2) etiketten.push("spielhoelle");
  if (schluss != null && schluss >= SPAETSCHICHT_AB) etiketten.push("spaetschicht");
  if (hat("cocktailbar") || getraenke.includes("cocktails")) {
    etiketten.push("cocktailAbend");
  }
  if (hat("weinbar") || (getraenke.includes("wein") && achsen.getraenk != null && achsen.getraenk >= 4)) {
    etiketten.push("weinkenner");
  }
  if (erfuelltMuss(k, "draussen")) etiketten.push("biergartenWetter");
  if (hat("sportsbar") || unterhaltung.includes("quiz_public_viewing")) {
    etiketten.push("fussballAbend");
  }
  if (unterhaltung.includes("live_musik")) etiketten.push("liveMusik");
  if (achsen.szene != null && achsen.szene >= 4.5) etiketten.push("szeneLaden");
  if (achsen.budget != null && achsen.budget <= 1.5) etiketten.push("schnaeppchen");
  if (k.rauchpolitik === "nicht_erlaubt") etiketten.push("rauchfrei");

  return etiketten;
}
