import Link from "next/link";

// Schlichtes horizontales Balken-Ranking ohne Diagramm-Bibliothek.
// Jede Zeile trägt ihren Wert als Text, die Farbe ist nur Zierde (eine
// einzige Reihe, daher keine Legende nötig).

export type BalkenEintrag = {
  schluessel: string;
  label: string;
  // kleine zweite Zeile unter dem Namen, z. B. die Stadt
  zusatz?: string | null;
  wert: number;
  anzeige: string; // formatierter Wert
  // Antippen öffnet z. B. die Karte an dieser Stelle
  href?: string;
};

export default function BalkenListe({
  eintraege,
  farbe = "#C89B3C",
}: {
  eintraege: BalkenEintrag[];
  farbe?: string;
}) {
  const max = Math.max(...eintraege.map((e) => e.wert), 1);
  return (
    <ol className="flex flex-col gap-2.5">
      {eintraege.map((e, i) => {
        const inhalt = (
          <>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="opacity-50 tabular-nums mr-1.5">{i + 1}.</span>
              {e.label}
              {e.zusatz && <span className="opacity-60"> · {e.zusatz}</span>}
            </span>
            <span className="tabular-nums font-semibold shrink-0">{e.anzeige}</span>
          </div>
          <div className="mt-1 h-2.5 rounded-r bg-bar-800">
            <div
              className="h-full rounded-r"
              style={{ width: `${Math.max(1, (e.wert / max) * 100)}%`, background: farbe }}
            />
          </div>
          </>
        );
        return (
          <li key={e.schluessel} title={`${e.label}: ${e.anzeige}`}>
            {e.href ? (
              <Link
                href={e.href}
                className="block rounded -mx-1 px-1 py-0.5 hover:bg-bar-800/60 [&_span.min-w-0]:underline [&_span.min-w-0]:decoration-brass-600 [&_span.min-w-0]:underline-offset-2"
              >
                {inhalt}
              </Link>
            ) : (
              inhalt
            )}
          </li>
        );
      })}
    </ol>
  );
}
