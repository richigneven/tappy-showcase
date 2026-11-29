import { ImageResponse } from "next/og";
import { getServerDictionary } from "@/lib/i18n/server";
import { BILD_GROESSE, FARBEN, ladeSchriften } from "@/lib/og/bild";

// Vorschaubild beim Teilen der Startseite und aller Seiten ohne eigenes Bild
export const runtime = "edge";
export const alt = "Tappy";
export const size = BILD_GROESSE;
export const contentType = "image/png";

export default async function Bild() {
  const dict = getServerDictionary();
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: FARBEN.hintergrund,
          border: `14px solid ${FARBEN.linie}`,
        }}
      >
        <div style={{ fontFamily: "Fraunces", fontWeight: 900, fontSize: 200, color: FARBEN.messing, letterSpacing: -6, lineHeight: 1 }}>
          Tappy
        </div>
        <div style={{ fontFamily: "Fraunces", fontWeight: 600, fontSize: 52, color: FARBEN.creme, marginTop: 36 }}>
          {dict.start.motto}
        </div>
        <div style={{ fontFamily: "Inter", fontSize: 32, color: FARBEN.creme, opacity: 0.6, marginTop: 20 }}>
          {dict.seo.bildUnterzeile}
        </div>
      </div>
    ),
    { ...BILD_GROESSE, fonts: await ladeSchriften() }
  );
}
