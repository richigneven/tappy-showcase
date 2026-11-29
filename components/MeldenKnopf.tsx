"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import {
  MAX_MELDE_TEXT,
  MELDE_GRUENDE,
  type MeldeArt,
  type MeldeGrund,
} from "@/lib/meldungen";

// Kleines Fähnchen zum Melden einer Bewertung, eines Fotos oder einer
// Kneipe. Öffnet ein Fenster mit Gründen; gesendet wird an /api/meldung.
// Mit verfasserId (Bewertung/Foto) kann man den Gast dort auch blockieren
// (Tabelle blockierungen, migration_blockieren.sql).
export default function MeldenKnopf({
  art,
  zielId,
  eingeloggt,
  verfasserId = null,
  mitText = false,
  className = "",
}: {
  art: MeldeArt;
  zielId: string;
  eingeloggt: boolean;
  verfasserId?: string | null;
  // Statt nur Fähnchen auch den Text "Melden" zeigen
  mitText?: boolean;
  className?: string;
}) {
  const { dict } = useTranslation();
  const t = dict.melden;

  const [offen, setOffen] = useState(false);
  const [grund, setGrund] = useState<MeldeGrund | null>(null);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"bereit" | "sendet" | "fertig" | "fehler">(
    "bereit"
  );
  const router = useRouter();
  const [block, setBlock] = useState<
    "aus" | "fragen" | "laeuft" | "fertig" | "fehler"
  >("aus");

  function schliessen() {
    setOffen(false);
    // Nach dem Blockieren neu laden, damit die Inhalte verschwinden
    if (block === "fertig") {
      router.refresh();
      return;
    }
    setBlock("aus");
    if (status === "fertig") return;
    setGrund(null);
    setText("");
    setStatus("bereit");
  }

  // Escape schließt das Fenster
  useEffect(() => {
    if (!offen) return;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key === "Escape") schliessen();
    };
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  });

  async function blockieren() {
    if (!verfasserId) return;
    setBlock("laeuft");
    const { error } = await createClient()
      .from("blockierungen")
      .insert({ blockiert: verfasserId });
    // 23505: war schon blockiert - auch gut
    setBlock(!error || error.code === "23505" ? "fertig" : "fehler");
  }

  async function senden() {
    if (!grund) return;
    setStatus("sendet");
    try {
      const res = await fetch("/api/meldung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ art, zielId, grund, text }),
      });
      setStatus(res.ok ? "fertig" : "fehler");
    } catch {
      setStatus("fehler");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOffen(true)}
        aria-label={t.knopf}
        title={t.knopf}
        className={`inline-flex items-center gap-1 text-cream/50 hover:text-warn transition-colors ${className}`}
      >
        <FaehnchenIcon />
        {mitText && <span className="text-xs underline">{t.knopfKneipe}</span>}
      </button>

      {offen && (
        <div
          className="fixed inset-0 z-[2000] bg-black/60 flex items-end sm:items-center justify-center p-4"
          onClick={schliessen}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm bg-bar-800 border border-bar-700 rounded-2xl p-5 text-sm text-cream"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display font-bold text-lg text-brass-500 mb-3">
              {t.titel[art]}
            </h2>

            {!eingeloggt ? (
              <>
                <p className="opacity-80 mb-4">{t.anmeldenNoetig}</p>
                <div className="flex gap-3 items-center">
                  <Link
                    href="/login"
                    className="bg-brass-500 text-bar-950 font-semibold px-4 py-2 rounded-lg"
                  >
                    {t.anmelden}
                  </Link>
                  <button type="button" onClick={schliessen} className="underline opacity-70">
                    {t.abbrechen}
                  </button>
                </div>
              </>
            ) : status === "fertig" ? (
              <>
                <p className="opacity-90 mb-4">{t.danke}</p>
                <button
                  type="button"
                  onClick={schliessen}
                  className="bg-brass-500 text-bar-950 font-semibold px-4 py-2 rounded-lg"
                >
                  {t.schliessen}
                </button>
              </>
            ) : (
              <>
                <fieldset className="space-y-2 mb-3">
                  <legend className="opacity-80 mb-2">{t.frage}</legend>
                  {(MELDE_GRUENDE[art] as readonly MeldeGrund[]).map((g) => (
                    <label key={g} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name={`grund-${zielId}`}
                        className="accent-brass-500"
                        checked={grund === g}
                        onChange={() => setGrund(g)}
                      />
                      <span>{t.gruende[g]}</span>
                    </label>
                  ))}
                </fieldset>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={MAX_MELDE_TEXT}
                  rows={2}
                  placeholder={t.textPlatzhalter}
                  className="w-full bg-bar-900 border border-bar-700 rounded-lg px-3 py-2 mb-3 text-cream placeholder:text-cream/40"
                />
                {status === "fehler" && (
                  <p className="text-warn text-xs mb-3">{t.fehler}</p>
                )}
                <div className="flex gap-3 items-center">
                  <button
                    type="button"
                    onClick={senden}
                    disabled={!grund || status === "sendet"}
                    className="bg-warn text-cream font-semibold px-4 py-2 rounded-lg disabled:opacity-50"
                  >
                    {status === "sendet" ? t.sendet : t.senden}
                  </button>
                  <button type="button" onClick={schliessen} className="underline opacity-70">
                    {t.abbrechen}
                  </button>
                </div>
              </>
            )}

            {eingeloggt && verfasserId && (
              <div className="mt-5 pt-4 border-t border-bar-700 text-xs">
                {block === "fertig" ? (
                  <p className="text-cream/90">{t.blockiertText}</p>
                ) : block === "aus" ? (
                  <button
                    type="button"
                    onClick={() => setBlock("fragen")}
                    className="underline text-cream/70 hover:text-warn"
                  >
                    {t.blockieren}
                  </button>
                ) : (
                  <>
                    <p className="opacity-80 mb-2">{t.blockierenFrage}</p>
                    {block === "fehler" && (
                      <p className="text-warn mb-2">{t.fehler}</p>
                    )}
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={blockieren}
                        disabled={block === "laeuft"}
                        className="text-warn underline font-semibold disabled:opacity-50"
                      >
                        {t.blockierenJa}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlock("aus")}
                        className="underline opacity-70"
                      >
                        {t.abbrechen}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function FaehnchenIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 22V4" />
      <path d="M4 4h13l-2.5 4L17 12H4" />
    </svg>
  );
}
