import { describe, expect, it } from "vitest";
import {
  bereinigeOeffnungszeiten,
  berechneOeffnungsstatus,
  erfuelltOeffnungsfilter,
} from "@/lib/oeffnungszeiten";
import type { Oeffnungszeiten } from "@/lib/types";

// Dienstag, 24.11.2026 (Ortszeit)
const dienstag = (stunde: number, minute = 0) => new Date(2026, 10, 24, stunde, minute);

const werktags18bis2: Oeffnungszeiten = {
  montag: { geschlossen: false, von: "18:00", bis: "02:00" },
  dienstag: { geschlossen: false, von: "18:00", bis: "02:00" },
  mittwoch: { geschlossen: true },
};

describe("Öffnungszeiten", () => {
  it("ist am Dienstag um 23 Uhr geöffnet, noch 3 Stunden", () => {
    const status = berechneOeffnungsstatus(werktags18bis2, dienstag(23));
    expect(status.offen).toBe(true);
    expect(status.minutenBisSchliessung).toBe(180);
    expect(status.schliesstFrueMorgensBis6Uhr).toBe(true);
  });

  it("zählt die Nacht nach Montag noch zum Montag (Dienstag 1 Uhr = offen)", () => {
    const status = berechneOeffnungsstatus(werktags18bis2, dienstag(1));
    expect(status.offen).toBe(true);
    expect(status.minutenBisSchliessung).toBe(60);
  });

  it("ist am Dienstag um 15 Uhr geschlossen (bekannt, nicht unbekannt)", () => {
    const status = berechneOeffnungsstatus(werktags18bis2, dienstag(15));
    expect(status).toMatchObject({ offen: false, unbekannt: false });
  });

  it("behandelt fehlende Angaben als unbekannt, nicht als geschlossen", () => {
    expect(berechneOeffnungsstatus(null, dienstag(20)).unbekannt).toBe(true);
    // Freitag ist im Beispiel nicht eingetragen
    const freitag = new Date(2026, 10, 27, 20, 0);
    expect(berechneOeffnungsstatus(werktags18bis2, freitag).unbekannt).toBe(true);
  });

  it("Filter: unbekannte Kneipen werden nicht ausgefiltert", () => {
    const unbekannt = berechneOeffnungsstatus(null, dienstag(20));
    expect(erfuelltOeffnungsfilter(unbekannt, "jetzt_offen")).toBe(true);
  });

  it("Filter „noch 4 Stunden“ greift nur bei genug Restzeit", () => {
    const status = berechneOeffnungsstatus(werktags18bis2, dienstag(23));
    expect(erfuelltOeffnungsfilter(status, "noch_2h")).toBe(true);
    expect(erfuelltOeffnungsfilter(status, "noch_4h")).toBe(false);
  });

  it("entfernt unvollständige Tage vor dem Speichern", () => {
    const bereinigt = bereinigeOeffnungszeiten({
      montag: { geschlossen: false, von: "18:00" }, // ohne "bis"
      dienstag: { geschlossen: true },
    });
    expect(bereinigt).toEqual({ dienstag: { geschlossen: true } });
  });
});
