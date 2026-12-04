import { describe, expect, it } from "vitest";
import { sicheresZiel } from "@/lib/kneipeEntwurf";

describe("Weiterleitung nach dem Login", () => {
  it("erlaubt Pfade innerhalb von Tappy", () => {
    expect(sicheresZiel("/kneipen/neu?entwurf=1")).toBe("/kneipen/neu?entwurf=1");
  });

  it("verhindert Weiterleitungen auf fremde Seiten", () => {
    expect(sicheresZiel("https://boese-seite.de")).toBeNull();
    expect(sicheresZiel("//boese-seite.de")).toBeNull();
    expect(sicheresZiel("/\\boese-seite.de")).toBeNull();
    expect(sicheresZiel(null)).toBeNull();
  });
});
