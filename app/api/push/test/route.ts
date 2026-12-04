import { NextResponse } from "next/server";
import webpush from "web-push";
import { createClient } from "@/lib/supabase/server";
import { PUSH_SCHLUESSEL_OEFFENTLICH } from "@/lib/push";

// Probe-Benachrichtigung an alle Geräte des angemeldeten Nutzers
// (Knopf im Profil). Braucht bei Vercel VAPID_PRIVATE_KEY.
export async function POST() {
  const geheim = process.env.VAPID_PRIVATE_KEY;
  if (!geheim) {
    console.error("Push: VAPID_PRIVATE_KEY fehlt");
    return NextResponse.json({ error: "nicht eingerichtet" }, { status: 500 });
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "nicht angemeldet" }, { status: 401 });

  // Nur die eigenen Geräte (Zugriffsregel push_abos_eigene)
  const { data: abos } = await supabase.from("push_abos").select("endpoint, p256dh, auth");
  if (!abos || abos.length === 0) {
    return NextResponse.json({ error: "kein Gerät" }, { status: 404 });
  }

  webpush.setVapidDetails("https://tappy-bar.com", PUSH_SCHLUESSEL_OEFFENTLICH, geheim);
  const inhalt = JSON.stringify({
    titel: "Prost! 🍺",
    text: "So sehen Benachrichtigungen von Tappy aus.",
    url: "/profil",
  });

  for (const abo of abos) {
    try {
      await webpush.sendNotification(
        { endpoint: abo.endpoint, keys: { p256dh: abo.p256dh, auth: abo.auth } },
        inhalt
      );
    } catch (err) {
      // Abgelaufene Anmeldung (Gerät hat Erlaubnis entzogen): aufräumen
      const status = (err as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await supabase.from("push_abos").delete().eq("endpoint", abo.endpoint);
      } else {
        console.error("Push:", status, err instanceof Error ? err.message : err);
      }
    }
  }
  return NextResponse.json({ ok: true });
}
