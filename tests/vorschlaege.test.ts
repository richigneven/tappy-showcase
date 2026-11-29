import { describe, expect, it } from "vitest";
import { erfuelltMuss, kneipenAchsen } from "@/lib/klassifizierung";
import {
  formatiereEntfernung,
  sortiereVorschlaege,
  type Kandidat,
} from "@/lib/vorschlaege";
import type { Geschmack, Kneipe } from "@/lib/types";

// Eine Tappy-Kneipe mit den nötigsten Angaben
function kneipe(werte: Partial<Kneipe> & Pick<Kneipe, "id" | "kneipentyp">): Kneipe {
  return {
    name: werte.id,
    adresse: null,
    land: "DE",
    lat: 52.52,
    lng: 13.4,
    beschreibung: null,
    erstellt_von: null,
    created_at: "2026-01-01",
    preisklasse: "$$",
    preis_0_5l_gezapft_betrag: null,
    preis_0_5l_gezapft_waehrung: "EUR",
    rauchpolitik: "unbekannt",
    getraenkearten: [],
    zahlungsoptionen: [],
    annehmlichkeiten: [],
    snacks_vorhanden: false,
    snack_optionen: [],
    entertainment_vorhanden: false,
    entertainment_optionen: [],
    entertainment_sonstiges: null,
    oeffnungszeiten: null,
    webseite: null,
    instagram: null,
    ...werte,
  };
}

const pub = kneipe({ id: "pub", kneipentyp: "pub", preisklasse: "$", getraenkearten: ["gezapftes_bier"] });
const cocktailbar = kneipe({
  id: "cocktail",
  kneipentyp: "cocktailbar",
  preisklasse: "$$$",
  getraenkearten: ["cocktails", "wein"],
  rauchpolitik: "erlaubt",
});

const biertrinker: Geschmack = {
  regler: { getraenk: 1, budget: 1, stimmung: 2, beschaeftigung: 3, szene: 2 },
  muss: [],
};

const kontext = (geschmack: Geschmack) => ({
  geschmack,
  standort: { lat: 52.52, lng: 13.4 },
  jetzt: new Date(2026, 10, 24, 20, 0),
  bekannt: new Set<string>(),
});

const kandidaten: Kandidat[] = [
  { art: "tappy", kneipe: cocktailbar, ratings: [4] },
  { art: "tappy", kneipe: pub, ratings: [4] },
];

describe("Einordnung der Kneipen", () => {
  it("ordnet den Pub beim Getränk Richtung Bier, die Cocktailbar Richtung Cocktail ein", () => {
    expect(kneipenAchsen(pub).getraenk).toBeLessThan(2);
    expect(kneipenAchsen(cocktailbar).getraenk).toBeGreaterThan(4);
  });

  it("erkennt „rauchfrei“ nur bei bekannter Rauchregel", () => {
    expect(erfuelltMuss(cocktailbar, "rauchfrei")).toBe(false);
    expect(erfuelltMuss(pub, "rauchfrei")).toBeNull(); // unbekannt
  });
});

describe("Vorschläge", () => {
  it("schlägt einem Biertrinker zuerst den Pub vor", () => {
    const liste = sortiereVorschlaege(kandidaten, kontext(biertrinker), new Set());
    expect(liste[0].schluessel).toBe("tappy:pub");
  });

  it("lässt Kneipen weg, die ein Muss-Kriterium sicher nicht erfüllen", () => {
    const rauchfrei = { ...biertrinker, muss: ["rauchfrei" as const] };
    const liste = sortiereVorschlaege(kandidaten, kontext(rauchfrei), new Set());
    expect(liste.map((v) => v.schluessel)).toEqual(["tappy:pub"]);
  });

  it("zeigt ausgeschlossene Kneipen (z. B. Daumen runter) nicht mehr", () => {
    const liste = sortiereVorschlaege(kandidaten, kontext(biertrinker), new Set(["tappy:pub"]));
    expect(liste.map((v) => v.schluessel)).toEqual(["tappy:cocktail"]);
  });

  it("formatiert Entfernungen lesbar", () => {
    expect(formatiereEntfernung(345)).toBe("350 m");
    expect(formatiereEntfernung(2340)).toBe("2,3 km");
  });
});
