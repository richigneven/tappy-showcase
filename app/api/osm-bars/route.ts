import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  fetchOsmBarPositionsInBounds,
  parseOsmOeffnungszeiten,
  type OsmBarPosition,
} from "@/lib/osm";
import type { Kneipentyp } from "@/lib/types";

type Grenzen = { south: number; west: number; north: number; east: number };

// Supabase begrenzt eine Abfrage standardmäßig auf 1000 Zeilen. Bei
// Zoomstufe 14+ reicht das selbst in Innenstädten.
const MAX_TREFFER = 1000;
// Weit herausgezoomt (grob=1, Zoomstufe 11-13, seit 04.11.2026): auf dem
// Land findet man so Kneipen ohne nah heranzuzoomen. Sind es mehr als das,
// liefert die Route gar nichts und meldet "zu viele" (Kopfzeile
// X-Zu-Viele) - ein zufälliger Ausschnitt wäre irreführend.
const MAX_TREFFER_GROB = 600;

// Zuerst die eigene Kopie der OSM-Kneipen (Tabelle osm_kneipen, siehe
// supabase/migration_osm_kneipen.sql) - unabhängig von den Overpass-Servern,
// die von Vercel aus zeitweise komplett ausfielen. Liefert null, wenn die
// Tabelle hier nichts kennt (Ausland, nicht importierte Gegend) oder die
// Abfrage scheitert - dann fragt die Route wie bisher Overpass.
async function ausEigenerTabelle(
  g: Grenzen,
  limit = MAX_TREFFER
): Promise<OsmBarPosition[] | null> {
  // Ohne Cookies: Die Daten sind öffentlich, und so bleibt die Antwort für
  // alle Nutzer gleich und darf zwischengespeichert werden.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false },
      // Next.js würde die Abfrage sonst dauerhaft in seinem Daten-Cache
      // ablegen - eine leere Antwort von vor dem Import bliebe dann ewig
      // stehen. Zwischengespeichert wird stattdessen die ganze Antwort über
      // den Cache-Control-Header unten (Vercel leert ihn bei jedem Deploy).
      global: {
        fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
      },
    }
  );
  const { data, error } = await supabase
    .from("osm_kneipen")
    // "*" statt einzelner Spalten: funktioniert vor und nach
    // migration_osm_kneipen_details.sql (Details/Land kamen später dazu)
    .select("*")
    .gte("lat", g.south)
    .lte("lat", g.north)
    .gte("lng", g.west)
    .lte("lng", g.east)
    .limit(limit);

  if (error) {
    console.error("osm_kneipen:", error.message);
    return null;
  }
  if (!data || data.length === 0) return null;

  return data.map((k) => ({
    osmId: k.osm_id,
    lat: k.lat,
    lng: k.lng,
    vorschau: {
      name: k.name,
      adresse: k.adresse ?? "",
      kneipentyp: k.kneipentyp as Kneipentyp,
      // Leere Felder kommen je nach CSV-Import als "" oder null
      ...(k.webseite ? { webseite: k.webseite } : {}),
      ...(k.instagram ? { instagram: k.instagram } : {}),
      ...(k.oeffnungszeiten
        ? { oeffnungszeiten: parseOsmOeffnungszeiten(k.oeffnungszeiten) }
        : {}),
      namen: {
        ...(k.name_de ? { de: k.name_de } : {}),
        ...(k.name_en ? { en: k.name_en } : {}),
      },
      // Seit migration_osm_kneipen_details.sql gibt es die Detail-Spalten
      // (alle Länder inkl. Deutschland neu exportiert, 01.11.2026). Dann
      // gilt der Eintrag als vollständig - Overpass lehnt Tappy ohnehin ab.
      vollstaendig: k.oeffnungszeiten !== undefined,
    },
  }));
}

// Mehrere Overpass-Server mit je bis zu 20 s Zeit (siehe lib/osm.ts) - ohne
// diese Angabe könnte Vercel die Route vorher abbrechen.
export const maxDuration = 30;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const south = Number(searchParams.get("south"));
  const west = Number(searchParams.get("west"));
  const north = Number(searchParams.get("north"));
  const east = Number(searchParams.get("east"));

  if ([south, west, north, east].some((n) => Number.isNaN(n))) {
    return NextResponse.json({ error: "Ungültige Koordinaten" }, { status: 400 });
  }

  const grob = searchParams.get("grob") === "1";
  const cacheKopf = {
    // Kneipendaten ändern sich selten: einen Tag zwischenspeichern und
    // danach noch eine Woche lang die alte Antwort ausliefern, während
    // im Hintergrund aktualisiert wird.
    "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
  };

  try {
    const grenzen = { south, west, north, east };
    if (grob) {
      // Nur die eigene Tabelle - Overpass für so große Ausschnitte nicht fragen
      const bars = (await ausEigenerTabelle(grenzen, MAX_TREFFER_GROB + 1)) ?? [];
      const zuViele = bars.length > MAX_TREFFER_GROB;
      return NextResponse.json(zuViele ? [] : bars, {
        headers: { ...cacheKopf, ...(zuViele ? { "X-Zu-Viele": "1" } : {}) },
      });
    }
    const bars =
      (await ausEigenerTabelle(grenzen)) ??
      (await fetchOsmBarPositionsInBounds(grenzen));
    return NextResponse.json(bars, {
      headers: {
        // Kneipendaten ändern sich selten: einen Tag zwischenspeichern und
        // danach noch eine Woche lang die alte Antwort ausliefern, während
        // im Hintergrund aktualisiert wird.
        "Cache-Control":
          "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    // Landet in den Vercel-Logs, Suche nach "Overpass:".
    console.error("Overpass:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        error: "Overpass-Anfrage fehlgeschlagen",
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
