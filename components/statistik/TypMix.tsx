"use client";

import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { STATISTIK_TYPEN, TYP_FARBEN, type StatistikTyp } from "./typFarben";

type Zeile = { schluessel: string; label: string; typen: Record<StatistikTyp, number> };

function anteile(typen: Record<StatistikTyp, number>) {
  const summe = STATISTIK_TYPEN.reduce((a, t) => a + typen[t], 0) || 1;
  return STATISTIK_TYPEN.map((t) => ({ typ: t, anteil: typen[t] / summe }));
}

const prozent = (x: number) => `${Math.round(x * 100)} %`;

// 100-%-Stapelbalken: Typ-Anteile je Zeile. Legende oben, Biergarten-Anteil
// als Text rechts, Werte per Antippen/Hover und als Tabelle.
export default function TypMix({
  gesamt,
  zeilen,
  zeilenHinweis,
}: {
  gesamt: Record<StatistikTyp, number>;
  // leer = nur der Gesamtbalken (z. B. für ein einzelnes Land)
  zeilen: Zeile[];
  zeilenHinweis?: string;
}) {
  const { dict } = useTranslation();
  const typName = (t: StatistikTyp) => dict.optionen.kneipentyp[t];

  const balken = (typen: Record<StatistikTyp, number>, label: string, hoch = false) => (
    <div
      className={`flex w-full overflow-hidden rounded ${hoch ? "h-5" : "h-3"} gap-[2px]`}
      role="img"
      aria-label={`${label}: ${anteile(typen)
        .map((a) => `${typName(a.typ)} ${prozent(a.anteil)}`)
        .join(", ")}`}
    >
      {anteile(typen).map(
        (a) =>
          a.anteil > 0 && (
            <div
              key={a.typ}
              title={`${typName(a.typ)}: ${prozent(a.anteil)}`}
              style={{ width: `${a.anteil * 100}%`, background: TYP_FARBEN[a.typ] }}
            />
          )
      )}
    </div>
  );

  return (
    <div>
      {/* Legende */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mb-3">
        {STATISTIK_TYPEN.map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm" style={{ background: TYP_FARBEN[t] }} />
            {typName(t)}
          </span>
        ))}
      </div>

      {/* Gesamt mit Zahlen */}
      {balken(gesamt, "Deutschland", true)}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs mt-1.5 mb-6 opacity-90">
        {anteile(gesamt).map((a) => (
          <span key={a.typ} className="tabular-nums">
            {typName(a.typ)} {prozent(a.anteil)}
          </span>
        ))}
      </div>

      {zeilen.length > 0 && (
      <>
      <div className="text-xs opacity-60 mb-2">{zeilenHinweis ?? dict.statistik.typMixHinweis}</div>
      <ol className="flex flex-col gap-2">
        {zeilen.map((z) => {
          const biergarten = anteile(z.typen).find((a) => a.typ === "biergarten")!.anteil;
          return (
            <li key={z.schluessel} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2 text-xs">
              <span className="truncate">{z.label}</span>
              {balken(z.typen, z.label)}
              <span className="tabular-nums text-right">{prozent(biergarten)}</span>
            </li>
          );
        })}
      </ol>

      <details className="mt-4 text-xs">
        <summary className="cursor-pointer text-brass-500 underline">
          {dict.statistik.tabelleZeigen}
        </summary>
        <div className="overflow-x-auto mt-2">
          <table className="w-full tabular-nums">
            <thead>
              <tr className="opacity-70">
                <th className="text-left font-normal py-1 pr-2"></th>
                {STATISTIK_TYPEN.map((t) => (
                  <th key={t} className="text-right font-normal py-1 px-1">{typName(t)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {zeilen.map((z) => (
                <tr key={z.schluessel} className="border-t border-bar-700">
                  <td className="py-1 pr-2">{z.label}</td>
                  {anteile(z.typen).map((a) => (
                    <td key={a.typ} className="text-right py-1 px-1">{prozent(a.anteil)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      </>
      )}
    </div>
  );
}
