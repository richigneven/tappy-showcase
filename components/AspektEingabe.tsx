"use client";

import { useState } from "react";

// Freitext-Tags (max. 3), z.B. für positive/negative Aspekte einer Bewertung.
// Eigene Datei statt in RatingForm verschachtelt, damit KneipeForm sie beim
// direkten Bewerten beim Anlegen mitbenutzen kann.
export default function AspektEingabe({
  werte,
  onChange,
  label,
  placeholder,
  entfernenLabel,
}: {
  werte: string[];
  onChange: (neu: string[]) => void;
  label: string;
  placeholder: string;
  entfernenLabel: string;
}) {
  const [eingabe, setEingabe] = useState("");

  function hinzufuegen() {
    const wert = eingabe.trim();
    if (!wert || werte.length >= 3 || werte.includes(wert)) return;
    onChange([...werte, wert]);
    setEingabe("");
  }

  return (
    <div>
      <span className="block mb-1.5 text-xs opacity-80">{label}</span>
      <div className="flex flex-wrap gap-1.5 mb-1.5">
        {werte.map((w) => (
          <span
            key={w}
            className="inline-flex items-center gap-1 bg-bar-700 border border-bar-700 rounded-full pl-2.5 pr-1 py-1 text-xs"
          >
            {w}
            <button
              type="button"
              onClick={() => onChange(werte.filter((x) => x !== w))}
              aria-label={entfernenLabel}
              className="opacity-60 hover:opacity-100 px-1"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      {werte.length < 3 && (
        <input
          value={eingabe}
          onChange={(e) => setEingabe(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              hinzufuegen();
            }
          }}
          onBlur={hinzufuegen}
          placeholder={placeholder}
          className="w-full bg-bar-800 border border-bar-700 rounded-lg px-3 py-1.5 text-xs focus-visible:border-brass-500"
        />
      )}
    </div>
  );
}
