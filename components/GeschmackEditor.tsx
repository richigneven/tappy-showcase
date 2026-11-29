"use client";

import { useTranslation } from "@/lib/i18n/LocaleProvider";
import {
  GESCHMACK_MUSS,
  GESCHMACK_REGLER,
  REGLER_MAX,
  REGLER_MIN,
} from "@/lib/geschmack";
import type { Geschmack, GeschmackMuss, GeschmackRegler } from "@/lib/types";

// Regler + Muss-Kriterien des Geschmacksprofils. Speichert nicht selbst,
// sondern meldet Änderungen nach oben - genutzt nach der Registrierung
// (/geschmack) und im Profil (ProfilForm).
export default function GeschmackEditor({
  wert,
  onChange,
}: {
  wert: Geschmack;
  onChange: (neu: Geschmack) => void;
}) {
  const { dict } = useTranslation();
  const t = dict.geschmack;

  function setzeRegler(regler: GeschmackRegler, zahl: number) {
    onChange({ ...wert, regler: { ...wert.regler, [regler]: zahl } });
  }

  function umschalten(m: GeschmackMuss) {
    const muss = wert.muss.includes(m)
      ? wert.muss.filter((x) => x !== m)
      : [...wert.muss, m];
    onChange({ ...wert, muss });
  }

  const stufen = Array.from(
    { length: REGLER_MAX - REGLER_MIN + 1 },
    (_, i) => REGLER_MIN + i
  );

  return (
    <div className="flex flex-col gap-6">
      {GESCHMACK_REGLER.map((regler) => {
        const texte = t.regler[regler];
        return (
          <div key={regler}>
            <div className="text-sm font-semibold mb-1">{texte.titel}</div>
            {regler === "beschaeftigung" && (
              <div className="text-xs opacity-60 mb-1">
                {t.beschaeftigungHinweis}
              </div>
            )}
            <input
              type="range"
              min={REGLER_MIN}
              max={REGLER_MAX}
              step={1}
              value={wert.regler[regler]}
              onChange={(e) => setzeRegler(regler, Number(e.target.value))}
              aria-label={`${texte.titel}: ${texte.links} – ${texte.rechts}`}
              className="w-full h-8 accent-brass-500 cursor-pointer"
            />
            {/* Einrastpunkte sichtbar machen */}
            <div className="flex justify-between px-[7px] -mt-1" aria-hidden="true">
              {stufen.map((s) => (
                <span
                  key={s}
                  className={`w-1.5 h-1.5 rounded-full ${
                    s === wert.regler[regler] ? "bg-brass-500" : "bg-bar-700"
                  }`}
                />
              ))}
            </div>
            <div className="flex justify-between text-xs opacity-80 mt-1">
              <span>{texte.links}</span>
              <span>{texte.rechts}</span>
            </div>
          </div>
        );
      })}

      <div>
        <div className="text-sm font-semibold mb-1">{t.mussTitel}</div>
        <div className="text-xs opacity-60 mb-2">{t.mussHinweis}</div>
        <div className="flex flex-wrap gap-2">
          {GESCHMACK_MUSS.map((m) => {
            const aktiv = wert.muss.includes(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => umschalten(m)}
                aria-pressed={aktiv}
                className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                  aktiv
                    ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                    : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
                }`}
              >
                {t.muss[m]}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
