import type { Metadata } from "next";
import { getServerDictionary } from "@/lib/i18n/server";

// Adresse der Seite für Sitemap, robots.txt und Vorschaubilder.
// Vorschau-Builds bei Vercel zeigen auf ihre eigene Adresse, damit die
// Vorschaubilder dort auch die neue Fassung zeigen.
export const SEITEN_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL
    ? `https://${process.env.VERCEL_BRANCH_URL}`
    : "https://tappy-eta.vercel.app");

// "{name} in {ort}" + { name: "X", ort: "Y" } -> "X in Y"
export function fuelle(text: string, werte: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, k) => String(werte[k] ?? ""));
}

// Ort aus "Straße 12, 50667 Köln" -> "Köln" (letzter Teil ohne PLZ)
export function ortAusAdresse(adresse: string | null | undefined): string | null {
  if (!adresse) return null;
  const teile = adresse.split(",").map((t) => t.trim()).filter(Boolean);
  // Nur ein Teil ("Hauptstraße 5") ist eher die Straße als der Ort
  if (teile.length < 2) return null;
  const ort = teile[teile.length - 1].replace(/^[A-Z]{0,2}-?\d{4,5}\s+/, "").trim();
  return ort && !/\d/.test(ort) ? ort : null;
}

type SeitenSchluessel = keyof ReturnType<typeof getServerDictionary>["seo"]["seiten"];

// Titel und Beschreibung einer Seite aus dem Wörterbuch. privat: nicht in
// Suchmaschinen aufnehmen (Anmeldung, Profil, Formulare).
export function seitenMetadaten(
  schluessel: SeitenSchluessel,
  { privat = false }: { privat?: boolean } = {}
): Metadata {
  const seite = getServerDictionary().seo.seiten[schluessel];
  return {
    title: seite.titel,
    description: seite.beschreibung,
    ...(privat ? { robots: { index: false, follow: true } } : {}),
  };
}
