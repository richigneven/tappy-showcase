import type { Locale } from "@/lib/i18n/translations";
import welt from "@/lib/statistik/welt.json";

// Deutsche Namen der US-Bundesstaaten, wo sie vom Englischen abweichen
const REGION_DE: Record<string, string> = {
  "US-CA": "Kalifornien",
};

// Name einer Region innerhalb eines Landes ("US-CA" -> "Kalifornien"),
// null, wenn der Code keine bekannte Region ist
export function regionName(code: string, locale: Locale): string | null {
  const region = (welt.regionen as Record<string, { land: string; name: string }>)[code];
  if (!region) return null;
  return (locale === "de" && REGION_DE[code]) || region.name;
}

// Ländername in der App-Sprache aus dem ISO-Code ("IT" -> "Italien"),
// über die eingebaute Intl-Bibliothek - keine eigene Übersetzungstabelle.
export function landName(code: string, locale: Locale): string {
  const region = regionName(code, locale);
  if (region) return region;
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
