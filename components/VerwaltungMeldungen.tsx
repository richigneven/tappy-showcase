"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import type { MeldeArt, MeldeGrund } from "@/lib/meldungen";

// Eine Zeile aus meldungen_liste() (migration_verwaltung.sql): alle offenen
// Meldungen zu einem Inhalt zusammengefasst
type Fall = {
  art: MeldeArt;
  ziel_id: string;
  anzahl: number;
  gruende: MeldeGrund[];
  texte: string[];
  letzte: string;
  ausgeblendet: boolean;
  kneipe_id: string | null;
  kneipe_name: string | null;
  bewertung_sterne: number | null;
  bewertung_text: string | null;
  bewertung_plus: string[] | null;
  bewertung_minus: string[] | null;
  foto_pfad: string | null;
  verfasser: string | null;
};

type Aktion = "ausblenden" | "verwerfen" | "erledigt" | "kneipe_loeschen";

export default function VerwaltungMeldungen() {
  const supabase = createClient();
  const { dict, locale } = useTranslation();
  const t = dict.verwaltung;

  const [faelle, setFaelle] = useState<Fall[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [loeschenFrage, setLoeschenFrage] = useState<string | null>(null);

  const laden = useCallback(async () => {
    const { data, error } = await supabase.rpc("meldungen_liste");
    if (error) setFehler(error.message);
    setFaelle((data as Fall[]) ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  async function bearbeiten(fall: Fall, aktion: Aktion) {
    setLaeuft(fall.ziel_id);
    setFehler(null);
    const { error } = await supabase.rpc("meldung_bearbeiten", {
      p_art: fall.art,
      p_ziel_id: fall.ziel_id,
      p_aktion: aktion,
    });
    setLaeuft(null);
    setLoeschenFrage(null);
    if (error) {
      setFehler(error.message);
      return;
    }
    setFaelle((alt) => (alt ?? []).filter((f) => f.ziel_id !== fall.ziel_id));
  }

  if (faelle === null) return <p className="text-sm opacity-70">{t.laedt}</p>;

  const datum = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div>
      {fehler && <p className="text-warn text-sm mb-4">{fehler}</p>}
      {faelle.length === 0 ? (
        <p className="text-sm opacity-80">{t.leer}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {faelle.map((f) => {
            const inhaltWeg =
              (f.art === "bewertung" && f.bewertung_sterne == null) ||
              (f.art === "foto" && !f.foto_pfad) ||
              (f.art === "kneipe" && !f.kneipe_name);
            const knopf =
              "text-xs font-semibold px-3 py-1.5 rounded-lg disabled:opacity-50";
            return (
              <li
                key={`${f.art}-${f.ziel_id}`}
                className="bg-bar-800 border border-bar-700 rounded-lg p-4 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="text-xs bg-bar-950 border border-bar-700 rounded-full px-2 py-0.5">
                    {t.arten[f.art]}
                  </span>
                  <span className="text-xs text-warn font-semibold">
                    {f.anzahl === 1 ? t.eineMeldung : `${f.anzahl} ${t.meldungen}`}
                  </span>
                  {f.ausgeblendet && (
                    <span className="text-xs bg-warn/20 border border-warn rounded-full px-2 py-0.5">
                      {t.istAusgeblendet}
                    </span>
                  )}
                  <span className="text-xs opacity-60 ml-auto">
                    {datum.format(new Date(f.letzte))}
                  </span>
                </div>

                {f.kneipe_id && f.kneipe_name && (
                  <Link
                    href={`/kneipen/${f.kneipe_id}`}
                    className="font-semibold text-brass-400 underline"
                  >
                    {f.kneipe_name}
                  </Link>
                )}

                <p className="mt-2 text-xs opacity-80">
                  {t.gruende}:{" "}
                  {Array.from(new Set(f.gruende))
                    .map((g) => dict.melden.gruende[g] ?? g)
                    .join(" · ")}
                </p>
                {f.texte.length > 0 && (
                  <ul className="mt-1 text-xs opacity-80 list-disc pl-4">
                    {f.texte.map((text, i) => (
                      <li key={i}>„{text}“</li>
                    ))}
                  </ul>
                )}

                {inhaltWeg ? (
                  <p className="mt-3 text-xs italic opacity-70">{t.inhaltWeg}</p>
                ) : f.art === "bewertung" ? (
                  <div className="mt-3 bg-bar-900 rounded-lg p-3">
                    <p className="text-xs opacity-70 mb-1">
                      {f.bewertung_sterne} / 5
                      {(f.bewertung_plus ?? []).map((a) => ` · + ${a}`).join("")}
                      {(f.bewertung_minus ?? []).map((a) => ` · − ${a}`).join("")}
                    </p>
                    <p>{f.bewertung_text || t.ohneText}</p>
                  </div>
                ) : f.art === "foto" && f.foto_pfad ? (
                  <a
                    href={supabase.storage.from("kneipen-fotos").getPublicUrl(f.foto_pfad).data.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 block w-40 aspect-square rounded-lg overflow-hidden border border-bar-700"
                  >
                    <img
                      src={supabase.storage.from("kneipen-fotos").getPublicUrl(f.foto_pfad).data.publicUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </a>
                ) : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  {f.art !== "kneipe" && !inhaltWeg && (
                    <button
                      type="button"
                      onClick={() => bearbeiten(f, "ausblenden")}
                      disabled={laeuft === f.ziel_id}
                      className={`${knopf} bg-warn text-cream`}
                    >
                      {f.ausgeblendet ? t.ausgeblendetLassen : t.ausblenden}
                    </button>
                  )}
                  {f.art === "kneipe" && !inhaltWeg && f.kneipe_id && (
                    <Link
                      href={`/kneipen/${f.kneipe_id}/bearbeiten`}
                      className={`${knopf} bg-bar-950 border border-brass-500 text-brass-400`}
                    >
                      {t.kneipeBearbeiten}
                    </Link>
                  )}
                  {f.art === "kneipe" && !inhaltWeg && (
                    <button
                      type="button"
                      onClick={() => bearbeiten(f, "erledigt")}
                      disabled={laeuft === f.ziel_id}
                      className={`${knopf} bg-brass-500 text-bar-950`}
                    >
                      {t.erledigt}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => bearbeiten(f, inhaltWeg ? "erledigt" : "verwerfen")}
                    disabled={laeuft === f.ziel_id}
                    className={`${knopf} bg-bar-950 border border-bar-700`}
                  >
                    {inhaltWeg
                      ? t.abhaken
                      : f.art !== "kneipe" && f.ausgeblendet
                        ? t.verwerfenEinblenden
                        : t.verwerfen}
                  </button>
                  {f.art === "kneipe" && !inhaltWeg &&
                    (loeschenFrage === f.ziel_id ? (
                      <span className="flex items-center gap-2 text-xs">
                        {t.loeschenFrage}
                        <button
                          type="button"
                          onClick={() => bearbeiten(f, "kneipe_loeschen")}
                          disabled={laeuft === f.ziel_id}
                          className="text-warn underline font-semibold"
                        >
                          {t.jaLoeschen}
                        </button>
                        <button
                          type="button"
                          onClick={() => setLoeschenFrage(null)}
                          className="underline opacity-70"
                        >
                          {t.abbrechen}
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setLoeschenFrage(f.ziel_id)}
                        className="text-xs underline text-warn px-1"
                      >
                        {t.kneipeLoeschen}
                      </button>
                    ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
