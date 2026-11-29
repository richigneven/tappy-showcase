import type { Oeffnungszeiten, Oeffnungstag } from "@/lib/types";

export type OeffnungsFilter = "jetzt_offen" | "noch_2h" | "noch_4h" | "bis_6_uhr";

export type Oeffnungsstatus = {
  offen: boolean;
  // true, wenn für den heutigen Wochentag noch nie Öffnungszeiten
  // eingetragen wurden - dann ist "geschlossen" nicht belegt, sondern schlicht
  // unbekannt, und soll nicht wie "geschlossen" behandelt werden.
  unbekannt: boolean;
  minutenBisSchliessung: number | null;
  schliesstFrueMorgensBis6Uhr: boolean;
};

const WOCHENTAGE: (keyof Oeffnungszeiten)[] = [
  "sonntag",
  "montag",
  "dienstag",
  "mittwoch",
  "donnerstag",
  "freitag",
  "samstag",
];

function zuMinuten(uhrzeit: string): number | null {
  const teile = uhrzeit.split(":");
  if (teile.length !== 2) return null;
  const stunden = Number(teile[0]);
  const minuten = Number(teile[1]);
  if (Number.isNaN(stunden) || Number.isNaN(minuten)) return null;
  return stunden * 60 + minuten;
}

// Ein Tag gilt nur als bekannt, wenn er ausdrücklich geschlossen ist oder
// beide Uhrzeiten eingetragen sind. "Geöffnet" ohne Uhrzeit ist unbekannt.
export function istTagBekannt(tag: Oeffnungstag | undefined): tag is Oeffnungstag {
  if (!tag) return false;
  return tag.geschlossen || (!!tag.von && !!tag.bis);
}

// Entfernt unvollständige Tage vor dem Speichern, damit nichts Geratenes in
// der Datenbank landet.
export function bereinigeOeffnungszeiten(
  oeffnungszeiten: Oeffnungszeiten
): Oeffnungszeiten {
  const ergebnis: Oeffnungszeiten = {};
  (Object.keys(oeffnungszeiten) as (keyof Oeffnungszeiten)[]).forEach((key) => {
    const tag = oeffnungszeiten[key];
    if (istTagBekannt(tag)) {
      ergebnis[key] = tag.geschlossen
        ? { geschlossen: true }
        : { geschlossen: false, von: tag.von, bis: tag.bis };
    }
  });
  return ergebnis;
}

function tagVon(oeffnungszeiten: Oeffnungszeiten, wochentagIndex: number): Oeffnungstag | undefined {
  const key = WOCHENTAGE[((wochentagIndex % 7) + 7) % 7];
  return oeffnungszeiten[key];
}

type Schicht = { minutenBisSchliessung: number; schliesstFrueMorgensBis6Uhr: boolean };

/**
 * Prüft, ob "jetzt" innerhalb der Öffnungszeiten liegt, die an `tag`
 * begonnen haben - inklusive Übernacht-Öffnungszeiten (bis <= von), bei
 * denen der Schließzeitpunkt erst am Folgetag liegt. `tagBeginnMinuten` ist
 * der Beginn dieses Tages auf einer gemeinsamen Achse relativ zu "jetzt"
 * (0 für heute, -1440 für gestern), damit heutige und gestrige
 * Übernacht-Schicht direkt miteinander verglichen werden können.
 */
function pruefeSchichtAbTag(
  tag: Oeffnungstag | undefined,
  tagBeginnMinuten: number,
  jetztMinuten: number
): Schicht | null {
  if (!tag || tag.geschlossen || !tag.von || !tag.bis) return null;
  const vonMin = zuMinuten(tag.von);
  const bisMin = zuMinuten(tag.bis);
  if (vonMin === null || bisMin === null) return null;

  const uebernacht = bisMin <= vonMin;
  const oeffnungMinuten = tagBeginnMinuten + vonMin;
  const schliessungMinuten =
    oeffnungMinuten + (uebernacht ? 1440 - vonMin + bisMin : bisMin - vonMin);

  if (jetztMinuten < oeffnungMinuten || jetztMinuten >= schliessungMinuten) return null;

  return {
    minutenBisSchliessung: schliessungMinuten - jetztMinuten,
    // "bis" ist bereits die Uhrzeit (0-1439) der Schließung; nur bei
    // Übernacht-Öffnungszeiten liegt sie tatsächlich nach Mitternacht.
    schliesstFrueMorgensBis6Uhr: uebernacht && bisMin <= 360,
  };
}

export function berechneOeffnungsstatus(
  oeffnungszeiten: Oeffnungszeiten | null,
  jetzt: Date
): Oeffnungsstatus {
  if (!oeffnungszeiten) {
    return {
      offen: false,
      unbekannt: true,
      minutenBisSchliessung: null,
      schliesstFrueMorgensBis6Uhr: false,
    };
  }

  const heuteIndex = jetzt.getDay();
  const jetztMinutenHeute = jetzt.getHours() * 60 + jetzt.getMinutes();
  const heuteTag = tagVon(oeffnungszeiten, heuteIndex);

  // Heutige Schicht kann noch offen sein, oder die von gestern begonnene
  // (bei Übernacht-Öffnungszeiten) - daher beide Tage prüfen.
  const heuteSchicht = pruefeSchichtAbTag(heuteTag, 0, jetztMinutenHeute);
  const gesternSchicht = pruefeSchichtAbTag(
    tagVon(oeffnungszeiten, heuteIndex - 1),
    -1440,
    jetztMinutenHeute
  );
  const schicht = heuteSchicht ?? gesternSchicht;

  if (schicht) {
    return {
      offen: true,
      unbekannt: false,
      minutenBisSchliessung: schicht.minutenBisSchliessung,
      schliesstFrueMorgensBis6Uhr: schicht.schliesstFrueMorgensBis6Uhr,
    };
  }

  // Kein vollständiger heutiger Eintrag (nie gespeichert oder ohne Uhrzeit) -
  // das ist "unbekannt", nicht "geschlossen". Ist der heutige Tag explizit
  // als geschlossen eingetragen, gilt das als sicheres "geschlossen".
  const unbekannt = !istTagBekannt(heuteTag);

  return { offen: false, unbekannt, minutenBisSchliessung: null, schliesstFrueMorgensBis6Uhr: false };
}

export function erfuelltOeffnungsfilter(status: Oeffnungsstatus, filter: OeffnungsFilter): boolean {
  // Ohne verlässliche Daten lieber mitlisten statt fälschlich als
  // "geschlossen" auszufiltern.
  if (status.unbekannt) return true;
  if (!status.offen) return false;

  switch (filter) {
    case "jetzt_offen":
      return true;
    case "noch_2h":
      return (status.minutenBisSchliessung ?? 0) >= 120;
    case "noch_4h":
      return (status.minutenBisSchliessung ?? 0) >= 240;
    case "bis_6_uhr":
      return status.schliesstFrueMorgensBis6Uhr;
  }
}
