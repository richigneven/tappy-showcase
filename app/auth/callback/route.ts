import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Nur Pfade innerhalb von Tappy zulassen. Sonst ließe sich mit
  // next=@boese-seite.de oder next=//boese-seite.de nach dem Login auf eine
  // fremde Seite weiterleiten (Phishing).
  const roh = searchParams.get("next") ?? "/";
  const next =
    roh.startsWith("/") && !roh.startsWith("//") && !roh.startsWith("/\\")
      ? roh
      : "/";

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?fehler=bestaetigung`);
}
