import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { begrenzer, imFeedbackBranchAblegen } from "@/lib/githubAblage";
import {
  MAX_MELDE_TEXT,
  MELDE_ARTEN,
  MELDE_GRUENDE,
  type MeldeArt,
} from "@/lib/meldungen";

const zuVieleAnfragen = begrenzer(5);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Speichert eine Meldung in Supabase (Tabelle meldungen) und legt sie
// zusätzlich als Datei auf dem Branch "feedback" (Ordner meldungen/) ab,
// mit einer Kopie des gemeldeten Inhalts, damit man sie ohne Datenbank
// prüfen kann.
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unbekannt";
  if (zuVieleAnfragen(ip)) {
    return NextResponse.json({ error: "zu_viele" }, { status: 429 });
  }

  const art = body.art as MeldeArt;
  const zielId = typeof body.zielId === "string" ? body.zielId : "";
  const grund = body.grund as string;
  const text =
    typeof body.text === "string" && body.text.trim()
      ? body.text.trim().slice(0, MAX_MELDE_TEXT)
      : null;
  if (
    !MELDE_ARTEN.includes(art) ||
    !UUID.test(zielId) ||
    !(MELDE_GRUENDE[art] as readonly string[]).includes(grund)
  ) {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "nicht_angemeldet" }, { status: 401 });
  }

  const id = randomUUID();
  const { error: dbFehler } = await supabase.from("meldungen").insert({
    id,
    gemeldet_von: user.id,
    art,
    ziel_id: zielId,
    grund,
    text,
  });

  // Schon einmal gemeldet: für den Nutzer trotzdem "danke"
  if (dbFehler?.code === "23505") {
    return NextResponse.json({ ok: true, schonGemeldet: true });
  }
  if (dbFehler) {
    console.error("Meldung: Speichern in Supabase fehlgeschlagen", dbFehler.message);
  }

  // Kopie des gemeldeten Inhalts für die Datei
  let kneipeId: string | null = null;
  let inhaltKopie = "";
  if (art === "bewertung") {
    const { data } = await supabase
      .from("bewertungen")
      .select("kneipe_id, rating, kommentar, positive_aspekte, negative_aspekte, user_id")
      .eq("id", zielId)
      .maybeSingle();
    kneipeId = data?.kneipe_id ?? null;
    if (data) {
      inhaltKopie = [
        `Sterne: ${data.rating}`,
        `Verfasser (user_id): ${data.user_id ?? "gelöscht"}`,
        `Plus: ${(data.positive_aspekte ?? []).join(", ") || "-"}`,
        `Minus: ${(data.negative_aspekte ?? []).join(", ") || "-"}`,
        `Kommentar: ${data.kommentar ?? "-"}`,
      ].join("\n");
    }
  } else if (art === "foto") {
    const { data } = await supabase
      .from("kneipen_fotos")
      .select("kneipe_id, storage_path, hochgeladen_von")
      .eq("id", zielId)
      .maybeSingle();
    kneipeId = data?.kneipe_id ?? null;
    if (data) {
      const url = supabase.storage
        .from("kneipen-fotos")
        .getPublicUrl(data.storage_path).data.publicUrl;
      inhaltKopie = `Foto: ${url}\nHochgeladen von (user_id): ${data.hochgeladen_von ?? "gelöscht"}`;
    }
  } else {
    kneipeId = zielId;
  }

  const { data: kneipe } = kneipeId
    ? await supabase
        .from("kneipen")
        .select("name, adresse")
        .eq("id", kneipeId)
        .maybeSingle()
    : { data: null };

  const zeitpunkt = new Date().toISOString();
  const inhalt = [
    "---",
    `datum: ${zeitpunkt}`,
    `art: ${art}`,
    `grund: ${grund}`,
    `ziel_id: ${zielId}`,
    `meldung_id: ${id}`,
    `kneipe: ${kneipe?.name ?? "-"} (${kneipeId ?? "-"})`,
    `adresse: ${kneipe?.adresse ?? "-"}`,
    `gemeldet_von: ${user.id}`,
    "---",
    "",
    "## Anmerkung",
    "",
    text ?? "-",
    "",
    ...(inhaltKopie ? ["## Gemeldeter Inhalt", "", inhaltKopie, ""] : []),
  ].join("\n");

  const imRepo = await imFeedbackBranchAblegen(
    `meldungen/${zeitpunkt.slice(0, 10)}_${art}_${grund}_${id.slice(0, 8)}.md`,
    inhalt,
    `Meldung (${art}, ${grund}): ${kneipe?.name ?? zielId}`,
    "Meldung"
  );

  if (dbFehler && !imRepo) {
    return NextResponse.json({ error: "Speichern fehlgeschlagen" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
