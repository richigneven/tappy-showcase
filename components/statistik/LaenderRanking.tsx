"use client";

import { useState } from "react";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import BalkenListe from "./BalkenListe";

export type RankingEintrag = {
  schluessel: string;
  label: string;
  anzahl: number;
  // null = kein sinnvoller Wert (z. B. Kleinststaat), fehlt dann bei "pro Einwohner"
  proHunderttausend: number | null;
  href?: string;
};

// Bundesländer bzw. Länder wahlweise nach absoluter Zahl oder je 100.000
// Einwohner
export default function LaenderRanking({
  eintraege,
  hinweis,
}: {
  eintraege: RankingEintrag[];
  hinweis: string;
}) {
  const { dict, locale } = useTranslation();
  const t = dict.statistik;
  const [modus, setModus] = useState<"anzahl" | "proEinwohner">("proEinwohner");
  const zahl = (x: number, stellen = 0) =>
    x.toLocaleString(locale === "en" ? "en-GB" : "de-DE", {
      minimumFractionDigits: stellen,
      maximumFractionDigits: stellen,
    });

  const sortiert =
    modus === "anzahl"
      ? [...eintraege].sort((a, b) => b.anzahl - a.anzahl)
      : eintraege
          .filter((e) => e.proHunderttausend != null)
          .sort((a, b) => (b.proHunderttausend ?? 0) - (a.proHunderttausend ?? 0));

  return (
    <div>
      <div className="flex gap-2 mb-4" role="group">
        {(["proEinwohner", "anzahl"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={modus === m}
            onClick={() => setModus(m)}
            className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${
              modus === m
                ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                : "border-bar-700 text-cream/80 hover:border-brass-500"
            }`}
          >
            {m === "anzahl" ? t.laenderAnzahl : t.laenderProEinwohner}
          </button>
        ))}
      </div>
      <BalkenListe
        eintraege={sortiert.map((e) => ({
          schluessel: e.schluessel,
          label: e.label,
          wert: modus === "anzahl" ? e.anzahl : e.proHunderttausend ?? 0,
          anzeige:
            modus === "anzahl" ? zahl(e.anzahl) : zahl(e.proHunderttausend ?? 0, 1),
          href: e.href,
        }))}
      />
      <p className="text-xs opacity-60 mt-3">{hinweis}</p>
    </div>
  );
}
