import { NextResponse } from "next/server";
import { fetchOsmBarDetails } from "@/lib/osm";

// Mehrere Overpass-Server mit je bis zu 20 s Zeit (siehe lib/osm.ts) - ohne
// diese Angabe könnte Vercel die Route vorher abbrechen.
export const maxDuration = 30;

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const details = await fetchOsmBarDetails(params.id);
    return NextResponse.json(details, {
      headers: {
        // Name/Adresse ändern sich selten - einen Tag zwischenspeichern.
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
