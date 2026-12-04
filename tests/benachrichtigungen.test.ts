import { describe, expect, it } from "vitest";
import { istRuhezeit, nachBesuchFaellig, tagInBerlin } from "@/lib/benachrichtigungen";

// Sonntag, 29.11.2026, 12:00 deutscher Zeit (= 11:00 UTC)
const jetzt = new Date("2026-11-29T11:00:00Z");
const gestern21Uhr = "2026-11-28T20:00:00Z";

const basis = {
  jetzt,
  angemeldet: new Set(["anna", "ben"]),
  bewertet: new Set<string>(),
  schonGeschickt: new Set<string>(),
  heuteBenachrichtigt: new Set<string>(),
};

describe("Zeit in Berlin", () => {
  it("rechnet den Kalendertag in deutscher Zeit", () => {
    // 23:30 UTC am 28.11. ist in Berlin schon der 29.11.
    expect(tagInBerlin(new Date("2026-11-28T23:30:00Z"))).toBe("2026-11-29");
  });

  it("erkennt die Ruhezeit 23–10 Uhr", () => {
    expect(istRuhezeit(new Date("2026-11-29T11:00:00Z"))).toBe(false); // 12 Uhr
    expect(istRuhezeit(new Date("2026-11-29T22:30:00Z"))).toBe(true); // 23:30 Uhr
    expect(istRuhezeit(new Date("2026-11-29T07:00:00Z"))).toBe(true); // 8 Uhr
  });
});

describe("Nach dem Kneipenbesuch", () => {
  it("fragt nach dem Check-in von gestern", () => {
    const ergebnis = nachBesuchFaellig({
      ...basis,
      checkins: [{ user_id: "anna", kneipe_id: "k1", kneipe_name: "Zur Linde", created_at: gestern21Uhr }],
    });
    expect(ergebnis).toEqual([{ user_id: "anna", kneipe_id: "k1", kneipe_name: "Zur Linde" }]);
  });

  it("fragt nicht, wenn schon bewertet, schon gefragt oder abgeschaltet", () => {
    const checkins = [
      { user_id: "anna", kneipe_id: "k1", kneipe_name: "Zur Linde", created_at: gestern21Uhr },
      { user_id: "ben", kneipe_id: "k2", kneipe_name: "Eck", created_at: gestern21Uhr },
      { user_id: "carla", kneipe_id: "k3", kneipe_name: "Bar", created_at: gestern21Uhr },
    ];
    const ergebnis = nachBesuchFaellig({
      ...basis,
      checkins,
      bewertet: new Set(["anna:k1"]),
      schonGeschickt: new Set(["ben:k2"]),
    });
    expect(ergebnis).toEqual([]); // carla hat Benachrichtigungen nicht an
  });

  it("schickt höchstens eine pro Person und Tag – die letzte Kneipe von gestern", () => {
    const ergebnis = nachBesuchFaellig({
      ...basis,
      checkins: [
        { user_id: "anna", kneipe_id: "k1", kneipe_name: "Erste", created_at: "2026-11-28T18:00:00Z" },
        { user_id: "anna", kneipe_id: "k2", kneipe_name: "Zweite", created_at: "2026-11-28T21:00:00Z" },
      ],
    });
    expect(ergebnis.map((n) => n.kneipe_name)).toEqual(["Zweite"]);

    const schonHeute = nachBesuchFaellig({
      ...basis,
      heuteBenachrichtigt: new Set(["anna"]),
      checkins: [{ user_id: "anna", kneipe_id: "k1", kneipe_name: "Zur Linde", created_at: gestern21Uhr }],
    });
    expect(schonHeute).toEqual([]);
  });

  it("ignoriert Check-ins von vorgestern und leere Gläser", () => {
    const ergebnis = nachBesuchFaellig({
      ...basis,
      checkins: [
        { user_id: "anna", kneipe_id: "k1", kneipe_name: "Alt", created_at: "2026-11-27T20:00:00Z" },
        { user_id: "ben", kneipe_id: null, kneipe_name: null, created_at: gestern21Uhr },
      ],
    });
    expect(ergebnis).toEqual([]);
  });
});
