import type { Kneipe, Kneipentyp } from "@/lib/types";

// Eine Kneipe kann mehrere Typen haben (seit 03.11.2026): `kneipentyp` ist
// der Haupttyp (bestimmt das Glas auf der Karte, Statistik, Vorschaubild),
// `weitere_kneipentypen` die übrigen (migration_weitere_kneipentypen.sql).
// Liefert alle Typen, Haupttyp zuerst, ohne Doppelte.
export function alleKneipentypen(
  k: Pick<Kneipe, "kneipentyp"> & { weitere_kneipentypen?: Kneipentyp[] | null }
): Kneipentyp[] {
  return Array.from(new Set([k.kneipentyp, ...(k.weitere_kneipentypen ?? [])]));
}
