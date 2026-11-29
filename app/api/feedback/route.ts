import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { begrenzer, imFeedbackBranchAblegen } from "@/lib/githubAblage";

const KATEGORIEN = ["fehler", "idee", "lob"] as const;
type Kategorie = (typeof KATEGORIEN)[number];

const MAX_NACHRICHT = 5000;

const LIMIT_PRO_MINUTE = 3;
const zuVieleAnfragen = begrenzer(LIMIT_PRO_MINUTE);

function kuerzen(wert: unknown, max: number): string | null {
  if (typeof wert !== "string") return null;
  const getrimmt = wert.trim();
  return getrimmt ? getrimmt.slice(0, max) : null;
}

// Legt die Einsendung als Markdown-Datei auf dem Branch "feedback" ab, damit
// Claude sie per `git fetch` lesen kann. Die E-Mail-Adresse kommt bewusst
// nicht in die Datei, nur der Hinweis, dass eine hinterlegt ist.
async function alsDateiImRepoAblegen(eintrag: {
  id: string;
  kategorie: Kategorie;
  nachricht: string;
  emailVorhanden: boolean;
  seite: string | null;
  sprache: string | null;
  userAgent: string | null;
  angemeldet: boolean;
}): Promise<boolean> {
  const zeitpunkt = new Date().toISOString();
  const dateiname = `feedback/${zeitpunkt.slice(0, 10)}_${eintrag.kategorie}_${eintrag.id.slice(0, 8)}.md`;
  const inhalt = [
    "---",
    `datum: ${zeitpunkt}`,
    `kategorie: ${eintrag.kategorie}`,
    `seite: ${eintrag.seite ?? "-"}`,
    `sprache: ${eintrag.sprache ?? "-"}`,
    `angemeldet: ${eintrag.angemeldet ? "ja" : "nein"}`,
    `email_hinterlegt: ${eintrag.emailVorhanden ? "ja (siehe Supabase)" : "nein"}`,
    `geraet: ${(eintrag.userAgent ?? "-").replace(/\n/g, " ")}`,
    "---",
    "",
    eintrag.nachricht,
    "",
  ].join("\n");

  return imFeedbackBranchAblegen(
    dateiname,
    inhalt,
    `Feedback (${eintrag.kategorie}) von ${eintrag.seite ?? "?"}`,
    "Feedback"
  );
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }

  // Honeypot: Dieses Feld ist für Menschen unsichtbar. Ist es gefüllt, war
  // es ein Bot - wir tun so, als hätte alles geklappt.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ ok: true });
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unbekannt";
  if (zuVieleAnfragen(ip)) {
    return NextResponse.json({ error: "zu_viele" }, { status: 429 });
  }

  const kategorie = body.kategorie as Kategorie;
  const nachricht = kuerzen(body.nachricht, MAX_NACHRICHT);
  if (!KATEGORIEN.includes(kategorie) || !nachricht) {
    return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  }

  const email = kuerzen(body.email, 320);
  const seite = kuerzen(body.seite, 500);
  const sprache = kuerzen(body.sprache, 10);
  const userAgent = kuerzen(request.headers.get("user-agent"), 500);

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // id selbst erzeugen statt per .select() zurückzulesen - es gibt bewusst
  // keine select-Policy auf der Tabelle.
  const id = randomUUID();
  const { error: dbFehler } = await supabase.from("feedback").insert({
    id,
    kategorie,
    nachricht,
    email,
    seite,
    sprache,
    user_agent: userAgent,
    user_id: user?.id ?? null,
  });

  const imRepo = await alsDateiImRepoAblegen({
    id,
    kategorie,
    nachricht,
    emailVorhanden: !!email,
    seite,
    sprache,
    userAgent,
    angemeldet: !!user,
  });

  if (dbFehler) {
    console.error("Feedback: Speichern in Supabase fehlgeschlagen", dbFehler.message);
  }

  // Erfolg, sobald es an mindestens einer Stelle gelandet ist
  if (dbFehler && !imRepo) {
    return NextResponse.json(
      { error: "Speichern fehlgeschlagen" },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
