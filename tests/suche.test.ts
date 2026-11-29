import { describe, expect, it } from "vitest";
import { suchform } from "@/lib/suchform";
import { alleKneipentypen } from "@/lib/kneipentypen";
import { ortAusOsm } from "@/lib/osmOrt";

describe("Suche ohne Akzente und Umlaute", () => {
  it("findet „Café Bräu“ mit „cafe brau“", () => {
    expect(suchform("Café Bräu")).toBe("cafe brau");
  });

  it("wandelt ß und skandinavische Zeichen um", () => {
    expect(suchform("Straße")).toBe("strasse");
    expect(suchform("Øl Bar")).toBe("ol bar");
  });
});

describe("Kneipentypen", () => {
  it("liefert den Haupttyp zuerst und keine Doppelten", () => {
    expect(
      alleKneipentypen({ kneipentyp: "pub", weitere_kneipentypen: ["biergarten", "pub"] })
    ).toEqual(["pub", "biergarten"]);
  });

  it("kommt ohne weitere Typen aus", () => {
    expect(alleKneipentypen({ kneipentyp: "bar" })).toEqual(["bar"]);
  });
});

describe("Ort einer OSM-Kneipe", () => {
  it("nimmt in Deutschland die Stadt aus der Adresse", () => {
    expect(ortAusOsm({ land: "DE", adresse: "Ring 1, 50667 Köln", gebiet: "NRW" })).toBe("Köln");
  });

  it("nimmt im Ausland das Gebiet", () => {
    expect(ortAusOsm({ land: "AT", adresse: null, gebiet: "Wien" })).toBe("Wien");
  });
});
