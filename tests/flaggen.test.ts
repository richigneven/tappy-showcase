import { describe, expect, it } from "vitest";
import { flaggeZuLand } from "@/lib/flaggen";

describe("flaggeZuLand", () => {
  it("findet Namen in verschiedenen Sprachen", () => {
    expect(flaggeZuLand("Deutschland")).toBe("🇩🇪");
    expect(flaggeZuLand("Mexico")).toBe("🇲🇽");
    expect(flaggeZuLand("España")).toBe("🇪🇸");
    expect(flaggeZuLand("österreich")).toBe("🇦🇹");
    expect(flaggeZuLand("DE")).toBe("🇩🇪");
  });

  it("liefert null bei Unbekanntem", () => {
    expect(flaggeZuLand("Atlantis")).toBeNull();
  });
});
