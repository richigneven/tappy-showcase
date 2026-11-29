import type {
  AblehnGrund,
  CheckinStimmung,
  Geschmack,
  GeschmackRegler,
  Kneipe,
  KneipenAchsen,
  Kneipentyp,
  VorschlagFeedback,
} from "@/lib/types";
import { GESCHMACK_REGLER, REGLER_MITTE } from "@/lib/geschmack";
import {
  erfuelltMuss,
  kneipenAchsen,
  kneipenEtiketten,
  type Etikett,
  type KneipeFuerKlassifizierung,
} from "@/lib/klassifizierung";
import { berechneOeffnungsstatus } from "@/lib/oeffnungszeiten";
import { distanzInMetern } from "@/lib/osm";

// Persönliche Kneipen-Vorschläge (Schritte 4-6 in IDEEN.md).
// Bewusst eine einfache, nachvollziehbare Punktzahl statt "KI":
//   Passung zum Geschmack (50 %) + Qualität (25 %) + Nähe (25 %)
//   + Zu-/Abschläge für Öffnungszeiten und unbekannte Muss-Kriterien.
// Kneipen, die ein Muss-Kriterium sicher nicht erfüllen, fallen raus.

export type OsmKandidat = {
  osm_id: string;
  name: string;
  kneipentyp: Kneipentyp;
  adresse: string | null;
  lat: number;
  lng: number;
};

export type Kandidat =
  | { art: "tappy"; kneipe: Kneipe; ratings: number[] }
  | { art: "osm"; osm: OsmKandidat };

export type Vorschlag = {
  schluessel: string; // "tappy:<id>" bzw. "osm:<osm_id>"
  kandidat: Kandidat;
  punkte: number;
  entfernungMeter: number;
  achsen: KneipenAchsen;
  // Achsen, auf denen die Kneipe gut zum Geschmack passt, mit Seite
  // (links/rechts) für den Text, z. B. budget/links = "Günstig"
  passendeAchsen: { regler: GeschmackRegler; seite: "links" | "rechts" }[];
  etiketten: Etikett[];
  jetztOffen: boolean;
  durchschnitt: number | null;
  // Deutlich besser bewertet als die Kneipen drumherum
  topInGegend: boolean;
};

// Ein Lern-Signal: Diese Kneipe (mit diesen Achsen) mochte der Nutzer
// (gewicht > 0) bzw. mochte er nicht (gewicht < 0).
export type LernSignal = { achsen: Partial<KneipenAchsen>; gewicht: number };

export const GEWICHT = {
  daumenHoch: 1,
  daumenRunter: -1,
  stammkneipe: 2,
  bewertung5: 1.5,
  bewertung4: 1,
  bewertungSchlecht: -1, // 1-2 Sterne
  // Check-ins: jeder Besuch ein schwacher Daumen hoch, wiederholte Besuche
  // addieren sich - höchstens so stark wie eine Stammkneipe
  checkin: 0.5,
  checkinMax: 2,
};

// Version der Vorschlags-Logik, wird bei jeder Anzeige mitgespeichert
// (Tabelle vorschlag_anzeigen). Bei größeren Änderungen an Gewichten oder
// Einordnung hochzählen, dann lassen sich alte und neue Logik vergleichen.
export const VORSCHLAG_VERSION = "v1";

// Stimmung aus einem Check-in auf der Stimmungs-Achse (1 gemütlich ... 5 Party)
const STIMMUNG_ACHSE: Record<CheckinStimmung, number> = {
  ruhig: 1.5,
  gemuetlich: 2.5,
  voll: 4.5,
};

export type Besuch = {
  schluessel: string; // "tappy:<id>" bzw. "osm:<osm_id>"
  achsen: KneipenAchsen;
  zeit: string;
  stimmung: CheckinStimmung | null;
};

// Lern-Signale aus Check-ins: je Kneipe ein Signal, Gewicht = Summe der
// (gealterten) Besuche, gedeckelt. Hat der Nutzer die Stimmung angegeben,
// ersetzt die zuletzt angegebene die geschätzte Stimmung der Kneipe - so
// lernt die Stimmungs-Achse aus echten Erlebnissen statt aus dem Typ.
export function signaleAusCheckins(besuche: Besuch[], jetzt: Date): LernSignal[] {
  const je_ort = new Map<string, Besuch[]>();
  for (const b of besuche) {
    je_ort.set(b.schluessel, [...(je_ort.get(b.schluessel) ?? []), b]);
  }
  const signale: LernSignal[] = [];
  for (const liste of Array.from(je_ort.values())) {
    const gewicht = Math.min(
      GEWICHT.checkinMax,
      liste.reduce((summe, b) => summe + GEWICHT.checkin * alterungsFaktor(b.zeit, jetzt), 0)
    );
    const neueste = [...liste].sort((a, b) => b.zeit.localeCompare(a.zeit));
    const stimmung = neueste.find((b) => b.stimmung)?.stimmung;
    const achsen = stimmung
      ? { ...neueste[0].achsen, stimmung: STIMMUNG_ACHSE[stimmung] }
      : neueste[0].achsen;
    signale.push({ achsen, gewicht });
  }
  return signale;
}

// Je größer, desto langsamer verschieben Rückmeldungen das Profil
const DAEMPFUNG = 3;

// Ältere Rückmeldungen zählen weniger: nach einem halben Jahr nur noch
// halb so viel, nach einem Jahr ein Viertel - Geschmack ändert sich.
export const HALBWERTSZEIT_TAGE = 180;
// So lange wird ein "Eher nicht" nicht wieder vorgeschlagen ...
export const SPERRE_TAGE = 180;
// ... bzw. nur so lange, wenn allein die Entfernung nicht gepasst hat
export const SPERRE_NUR_ENTFERNUNG_TAGE = 14;

// Bewertungen ohne eigene Grundlage werden in Richtung dieses Werts
// gezogen. Gibt es in der Gegend genug Bewertungen, nehmen wir stattdessen
// deren Durchschnitt - dann zählt, ob eine Kneipe besser ist als ihre
// Nachbarn, nicht nur ihre absolute Sternezahl.
const STANDARD_SCHNITT = 3.5;
const MIN_BEWERTUNGEN_FUER_GEBIETSSCHNITT = 5;
// Wie viele "gedachte" Bewertungen mit dem Schnitt hinzukommen
const VORSCHUSS_ANZAHL = 2;
// Ab so viel über dem Gebietsschnitt (und genug Bewertungen) gibt es das
// Abzeichen "Top in der Gegend"
const TOP_ABSTAND = 0.4;
const TOP_MIN_BEWERTUNGEN = 3;

const MS_PRO_TAG = 24 * 60 * 60 * 1000;

export function alterInTagen(datum: string | null | undefined, jetzt: Date): number {
  if (!datum) return 0;
  return Math.max(0, (jetzt.getTime() - new Date(datum).getTime()) / MS_PRO_TAG);
}

export function alterungsFaktor(datum: string | null | undefined, jetzt: Date): number {
  return Math.pow(0.5, alterInTagen(datum, jetzt) / HALBWERTSZEIT_TAGE);
}

const ACHSEN_GRUENDE: GeschmackRegler[] = [
  "getraenk",
  "budget",
  "stimmung",
  "beschaeftigung",
  "szene",
];

// Lern-Signal aus einem Daumen. Mit Gründen lernt nur die genannte Achse;
// nur "entfernung" sagt nichts über den Geschmack (null).
export function signalAusRueckmeldung(
  r: Pick<VorschlagFeedback, "gefallen" | "achsen" | "gruende" | "created_at">,
  jetzt: Date
): LernSignal | null {
  const gruende = r.gruende ?? [];
  const achsenGruende = gruende.filter((g): g is GeschmackRegler =>
    ACHSEN_GRUENDE.includes(g as GeschmackRegler)
  );
  if (!r.gefallen && gruende.length > 0 && achsenGruende.length === 0) return null;

  let achsen: Partial<KneipenAchsen> = r.achsen ?? {};
  if (!r.gefallen && achsenGruende.length > 0) {
    achsen = Object.fromEntries(
      achsenGruende.map((a) => [a, r.achsen?.[a] ?? null])
    ) as Partial<KneipenAchsen>;
  }
  const basis = r.gefallen ? GEWICHT.daumenHoch : GEWICHT.daumenRunter;
  return { achsen, gewicht: basis * alterungsFaktor(r.created_at, jetzt) };
}

// Ist ein "Eher nicht" noch gesperrt? Danach darf die Kneipe wieder kommen.
export function istNochGesperrt(
  r: Pick<VorschlagFeedback, "gefallen" | "gruende" | "created_at">,
  jetzt: Date
): boolean {
  if (r.gefallen) return false;
  const nurEntfernung =
    (r.gruende ?? []).length > 0 && (r.gruende ?? []).every((g) => g === "entfernung");
  const sperre = nurEntfernung ? SPERRE_NUR_ENTFERNUNG_TAGE : SPERRE_TAGE;
  return alterInTagen(r.created_at, jetzt) < sperre;
}

// Durchschnitt aller Bewertungen der geladenen Gegend (oder Standardwert)
export function gebietsSchnitt(kandidaten: Kandidat[]): number {
  const alle = kandidaten.flatMap((k) => (k.art === "tappy" ? k.ratings : []));
  if (alle.length < MIN_BEWERTUNGEN_FUER_GEBIETSSCHNITT) return STANDARD_SCHNITT;
  return alle.reduce((a, b) => a + b, 0) / alle.length;
}

export const ABLEHN_GRUENDE: AblehnGrund[] = [...ACHSEN_GRUENDE, "entfernung"];

export function kandidatSchluessel(k: Kandidat): string {
  return k.art === "tappy" ? `tappy:${k.kneipe.id}` : `osm:${k.osm.osm_id}`;
}

export function kandidatFuerKlassifizierung(k: Kandidat): KneipeFuerKlassifizierung {
  return k.art === "tappy" ? k.kneipe : { kneipentyp: k.osm.kneipentyp };
}

// Geschmack nach Rückmeldungen: Jede Achse wird ein Stück zu gemochten
// Kneipen hin- und von nicht gemochten weggeschoben. Die Regler selbst
// bleiben unverändert gespeichert - das Gelernte wird jedes Mal neu
// berechnet und ist so jederzeit nachvollziehbar.
export function gelernterGeschmack(g: Geschmack, signale: LernSignal[]): Geschmack {
  const regler = { ...g.regler };
  for (const r of GESCHMACK_REGLER) {
    const basis = g.regler[r];
    let zaehler = 0;
    let nenner = DAEMPFUNG;
    for (const s of signale) {
      const wert = s.achsen[r];
      if (wert == null) continue;
      zaehler += s.gewicht * (wert - basis);
      nenner += Math.abs(s.gewicht);
    }
    regler[r] = Math.min(5, Math.max(1, basis + zaehler / nenner));
  }
  return { ...g, regler };
}

// Bewertung mit "Vorschuss": Wenige Bewertungen werden Richtung
// Gebietsschnitt gezogen, damit eine einzelne 5 nicht alles schlägt.
function geglaetteterSchnitt(ratings: number[], schnitt: number): number {
  const summe = ratings.reduce((a, b) => a + b, 0) + schnitt * VORSCHUSS_ANZAHL;
  return summe / (ratings.length + VORSCHUSS_ANZAHL);
}

export function bewerteKandidat(
  kandidat: Kandidat,
  kontext: {
    geschmack: Geschmack | null; // null = kein Profil, nur Nähe/Qualität
    standort: { lat: number; lng: number };
    jetzt: Date;
    bekannt: Set<string>; // schon besucht/bewertet: leicht abwerten
    gebietsSchnitt?: number; // siehe gebietsSchnitt(); sonst 3,5
    // Vor wie vielen Tagen zuletzt gezeigt (auch ohne Daumen), siehe
    // lib/zuletztGezeigt.ts - frisch Gezeigtes rutscht nach hinten
    zuletztGezeigt?: Map<string, number>;
  }
): Vorschlag | null {
  const k = kandidatFuerKlassifizierung(kandidat);
  const achsen = kneipenAchsen(k);
  const position = kandidat.art === "tappy" ? kandidat.kneipe : kandidat.osm;
  const entfernungMeter = distanzInMetern(
    kontext.standort.lat,
    kontext.standort.lng,
    position.lat,
    position.lng
  );
  const schluessel = kandidatSchluessel(kandidat);

  let zuschlag = 0;

  // Muss-Kriterien: sicher nicht erfüllt -> raus, unbekannt -> kleiner Abzug
  for (const m of kontext.geschmack?.muss ?? []) {
    const erfuellt = erfuelltMuss(k, m);
    if (erfuellt === false) return null;
    if (erfuellt === null) zuschlag -= 0.04;
  }

  // Passung: mittlerer Abstand auf den bekannten Achsen
  let passung = 0.5;
  const passendeAchsen: Vorschlag["passendeAchsen"] = [];
  if (kontext.geschmack) {
    const abstaende: number[] = [];
    for (const r of GESCHMACK_REGLER) {
      const wert = achsen[r];
      if (wert == null) continue;
      const wunsch = kontext.geschmack.regler[r];
      abstaende.push(Math.abs(wunsch - wert));
      // Als Begründung nur, wenn der Nutzer eine klare Richtung hat
      if (Math.abs(wunsch - wert) <= 0.9 && Math.abs(wunsch - REGLER_MITTE) >= 1) {
        passendeAchsen.push({ regler: r, seite: wert < REGLER_MITTE ? "links" : "rechts" });
      }
    }
    if (abstaende.length > 0) {
      passung = 1 - abstaende.reduce((a, b) => a + b, 0) / abstaende.length / 4;
    }
  }

  // Qualität: Tappy-Bewertungen, verglichen mit der Gegend. OSM-Kneipen
  // sind unbekannt und liegen knapp unter einer unbewerteten Tappy-Kneipe.
  const ratings = kandidat.art === "tappy" ? kandidat.ratings : [];
  const schnitt = kontext.gebietsSchnitt ?? STANDARD_SCHNITT;
  const geglaettet = geglaetteterSchnitt(ratings, schnitt);
  // 0,5 = so gut wie der Gebietsschnitt (je Stern darüber/darunter
  // +-0,25), dazu ein kleiner Anteil absolute Sterne, damit eine Gegend
  // voller schwacher Kneipen nicht alle zu "guten" macht
  const q =
    kandidat.art === "tappy"
      ? Math.min(1, Math.max(0, 0.5 + (geglaettet - schnitt) / 4 + (geglaettet - 3) / 8))
      : 0.4;
  const topInGegend =
    ratings.length >= TOP_MIN_BEWERTUNGEN && geglaettet >= schnitt + TOP_ABSTAND;

  // Nähe: in ca. 1,2 km fällt der Wert auf gut ein Drittel
  const naehe = Math.exp(-entfernungMeter / 1200);

  // Öffnungszeiten (nur bei Tappy-Kneipen bekannt)
  let jetztOffen = false;
  if (kandidat.art === "tappy") {
    const status = berechneOeffnungsstatus(kandidat.kneipe.oeffnungszeiten, kontext.jetzt);
    jetztOffen = status.offen;
    if (status.offen) zuschlag += 0.1;
    else if (!status.unbekannt) zuschlag -= 0.3;
  }

  if (kontext.bekannt.has(schluessel)) zuschlag -= 0.15;

  const tageSeitGezeigt = kontext.zuletztGezeigt?.get(schluessel);
  if (tageSeitGezeigt != null && tageSeitGezeigt < KUERZLICH_GEZEIGT_TAGE) {
    zuschlag -= KUERZLICH_GEZEIGT_ABZUG * (1 - tageSeitGezeigt / KUERZLICH_GEZEIGT_TAGE);
  }

  return {
    schluessel,
    kandidat,
    punkte: 0.5 * passung + 0.25 * q + 0.25 * naehe + zuschlag,
    entfernungMeter,
    achsen,
    passendeAchsen,
    etiketten: kneipenEtiketten(k),
    jetztOffen,
    topInGegend,
    durchschnitt:
      ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
  };
}

export function sortiereVorschlaege(
  kandidaten: Kandidat[],
  kontext: Parameters<typeof bewerteKandidat>[1],
  ausgeschlossen: Set<string>
): Vorschlag[] {
  const mitSchnitt = { ...kontext, gebietsSchnitt: gebietsSchnitt(kandidaten) };
  return kandidaten
    .filter((k) => !ausgeschlossen.has(kandidatSchluessel(k)))
    .map((k) => bewerteKandidat(k, mitSchnitt))
    .filter((v): v is Vorschlag => v !== null)
    .sort((a, b) => b.punkte - a.punkte);
}

// Abwechslung (1): Statt immer Platz 1 zu zeigen, wird unter den besten
// Treffern gelost - je besser, desto mehr Lose. Die TEMPERATUR bestimmt, wie
// stark der Zufall wirkt: kleiner = fast immer der Beste, größer = bunter.
// Ein Punkte-Unterschied von 0,1 bedeutet bei 0,06 etwa 5-mal weniger Lose.
export const ZUFALL_TEMPERATUR = 0.06;
// Nur wer höchstens so weit hinter dem Besten liegt, kommt in die Lostrommel
const ZUFALL_MAX_ABSTAND = 0.25;
const ZUFALL_MAX_ANZAHL = 8;

// Abwechslung (2): Kürzlich Gezeigtes bekommt einen Abzug, der in dieser
// Zeit auf null abklingt
export const KUERZLICH_GEZEIGT_TAGE = 7;
const KUERZLICH_GEZEIGT_ABZUG = 0.3;

export function waehleVorschlag(
  sortiert: Vorschlag[],
  zufall: () => number = Math.random
): Vorschlag | null {
  if (sortiert.length === 0) return null;
  const bester = sortiert[0].punkte;
  const lostrommel = sortiert
    .slice(0, ZUFALL_MAX_ANZAHL)
    .filter((v) => bester - v.punkte <= ZUFALL_MAX_ABSTAND);
  const lose = lostrommel.map((v) => Math.exp((v.punkte - bester) / ZUFALL_TEMPERATUR));
  let wurf = zufall() * lose.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lostrommel.length; i++) {
    wurf -= lose[i];
    if (wurf <= 0) return lostrommel[i];
  }
  return lostrommel[lostrommel.length - 1];
}

export function formatiereEntfernung(meter: number): string {
  if (meter < 1000) return `${Math.max(10, Math.round(meter / 10) * 10)} m`;
  return `${(meter / 1000).toFixed(1).replace(".", ",")} km`;
}
