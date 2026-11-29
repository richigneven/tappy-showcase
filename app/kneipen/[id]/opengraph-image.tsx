import { ImageResponse } from "next/og";
import { createClient } from "@supabase/supabase-js";
import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import { BILD_GROESSE, FARBEN, ladeSchriften } from "@/lib/og/bild";
import { ladeKneipeKurz } from "@/lib/kneipeKurz";

// Vorschaubild beim Teilen einer Kneipe: Name, Ort, Typ und Bewertung
export const runtime = "edge";
export const alt = "Tappy";
export const size = BILD_GROESSE;
export const contentType = "image/png";

export default async function Bild({ params }: { params: { id: string } }) {
  const dict = getServerDictionary();
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const k = await ladeKneipeKurz(supabase, params.id, getServerLocale()).catch(() => null);
  const name = k?.name ?? "Tappy";
  const namensGroesse = name.length > 40 ? 64 : name.length > 24 ? 80 : 104;
  const zeile = k ? [k.typ, k.ort].filter(Boolean).join(" · ") : dict.seo.bildUnterzeile;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: FARBEN.hintergrund,
          border: `14px solid ${FARBEN.linie}`,
        }}
      >
        <div style={{ fontFamily: "Fraunces", fontWeight: 900, fontSize: 56, color: FARBEN.messing, letterSpacing: -2 }}>
          Tappy
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Fraunces", fontWeight: 900, fontSize: namensGroesse, color: FARBEN.creme, lineHeight: 1.05, letterSpacing: -2 }}>
            {name}
          </div>
          <div style={{ fontFamily: "Inter", fontSize: 38, color: FARBEN.creme, opacity: 0.7, marginTop: 20 }}>
            {zeile}
          </div>
          {k && (
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 28 }}>
              {k.schnitt && (
                <div style={{ fontFamily: "Fraunces", fontWeight: 900, fontSize: 64, color: FARBEN.messing, marginRight: 20 }}>
                  {`${k.schnitt} / 5`}
                </div>
              )}
              <div style={{ fontFamily: "Inter", fontSize: 34, color: FARBEN.messingHell }}>
                {k.bewertungenText}
              </div>
            </div>
          )}
        </div>

        <div style={{ fontFamily: "Fraunces", fontWeight: 600, fontSize: 34, color: FARBEN.messingHell }}>
          {dict.start.motto}
        </div>
      </div>
    ),
    { ...BILD_GROESSE, fonts: await ladeSchriften() }
  );
}
