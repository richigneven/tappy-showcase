import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { PUSH_SCHLUESSEL_OEFFENTLICH } from "@/lib/push";
import { istRuhezeit, nachBesuchFaellig, tagInBerlin } from "@/lib/benachrichtigungen";

// Täglicher Versand der Benachrichtigungen (Zeitplan in vercel.json, gegen
// Mittag). Vercel ruft die Route mit "Authorization: Bearer <CRON_SECRET>"
// auf – ohne diesen Schlüssel passiert nichts. Liest Daten aller Nutzer,
// braucht daher den Service-Schlüssel (SUPABASE_SERVICE_ROLE_KEY).
// Bisher ein Thema: „Nach dem Kneipenbesuch“.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}` || !process.env.CRON_SECRET) {
    return NextResponse.json({ error: "nicht erlaubt" }, { status: 401 });
  }
  const serviceSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const vapidGeheim = process.env.VAPID_PRIVATE_KEY;
  if (!serviceSchluessel || !vapidGeheim) {
    console.error("Benachrichtigungen: SUPABASE_SERVICE_ROLE_KEY oder VAPID_PRIVATE_KEY fehlt");
    return NextResponse.json({ error: "nicht eingerichtet" }, { status: 500 });
  }

  const jetzt = new Date();
  if (istRuhezeit(jetzt)) return NextResponse.json({ ruhezeit: true });

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceSchluessel, {
    auth: { persistSession: false },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }) },
  });
  webpush.setVapidDetails("https://tappy-bar.com", PUSH_SCHLUESSEL_OEFFENTLICH, vapidGeheim);

  // Wer hat Benachrichtigungen und das Thema an?
  const { data: einstellungen } = await supabase
    .from("benachrichtigung_einstellungen")
    .select("user_id")
    .eq("hauptschalter", true)
    .eq("nach_besuch", true);
  const angemeldet = new Set((einstellungen ?? []).map((e) => e.user_id as string));
  if (angemeldet.size === 0) return NextResponse.json({ verschickt: 0 });
  const nutzer = Array.from(angemeldet);

  // Check-ins der letzten zwei Tage (die Logik nimmt nur die von gestern)
  const seit = new Date(jetzt.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const { data: checkins } = await supabase
    .from("checkins")
    .select("user_id, kneipe_id, created_at, kneipen(name)")
    .in("user_id", nutzer)
    .gte("created_at", seit);

  const { data: bewertungen } = await supabase
    .from("bewertungen")
    .select("user_id, kneipe_id")
    .in("user_id", nutzer);

  const { data: gesendet } = await supabase
    .from("benachrichtigungen_gesendet")
    .select("user_id, thema, bezug, gesendet_am")
    .in("user_id", nutzer);

  const heute = tagInBerlin(jetzt);
  const faellig = nachBesuchFaellig({
    jetzt,
    angemeldet,
    checkins: (checkins ?? []).map((c) => ({
      user_id: c.user_id as string,
      kneipe_id: c.kneipe_id as string | null,
      kneipe_name: (c.kneipen as unknown as { name: string } | null)?.name ?? null,
      created_at: c.created_at as string,
    })),
    bewertet: new Set((bewertungen ?? []).map((b) => `${b.user_id}:${b.kneipe_id}`)),
    schonGeschickt: new Set(
      (gesendet ?? []).filter((g) => g.thema === "nach_besuch").map((g) => `${g.user_id}:${g.bezug}`)
    ),
    heuteBenachrichtigt: new Set(
      (gesendet ?? []).filter((g) => tagInBerlin(new Date(g.gesendet_am)) === heute).map((g) => g.user_id)
    ),
  });

  let verschickt = 0;
  for (const n of faellig) {
    const { data: abos } = await supabase
      .from("push_abos")
      .select("endpoint, p256dh, auth")
      .eq("user_id", n.user_id);
    const inhalt = JSON.stringify({
      titel: "Na, wie war's gestern? 🍺",
      text: `Im ${n.kneipe_name} – ein, zwei Krüge? Deine Bewertung hilft anderen Durstigen.`,
      url: `/kneipen/${n.kneipe_id}`,
    });
    let angekommen = false;
    for (const abo of abos ?? []) {
      try {
        await webpush.sendNotification(
          { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
          inhalt
        );
        angekommen = true;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await supabase.from("push_abos").delete().eq("endpoint", abo.endpoint);
        } else {
          console.error("Benachrichtigungen:", status, err instanceof Error ? err.message : err);
        }
      }
    }
    if (angekommen) {
      await supabase
        .from("benachrichtigungen_gesendet")
        .insert({ user_id: n.user_id, thema: "nach_besuch", bezug: n.kneipe_id });
      verschickt++;
    }
  }

  return NextResponse.json({ verschickt });
}
