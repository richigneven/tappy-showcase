"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

export type BelohnungsArt = "eintragen" | "bewerten" | "feedback";

// Belohnung nach dem Eintragen/Bewerten: ein zufälliger Spruch, der nur über
// den "Prost!"-Button geschlossen werden kann - kein Schließen per Klick
// daneben oder Escape, damit der Moment nicht versehentlich verpufft.
export default function BelohnungsDialog({
  art,
  onSchliessen,
}: {
  art: BelohnungsArt;
  onSchliessen: () => void;
}) {
  const { dict } = useTranslation();
  const sprueche = dict.belohnung[art];
  const [index] = useState(() => Math.floor(Math.random() * sprueche.length));
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    buttonRef.current?.focus();
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="belohnung-spruch"
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-bar-950/80 px-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-brass-500/60 bg-bar-900 p-6 text-center shadow-2xl">
        <div className="text-4xl mb-3" aria-hidden="true">
          🍻
        </div>
        <p id="belohnung-spruch" className="font-display text-lg text-cream mb-6">
          {sprueche[index % sprueche.length]}
        </p>
        <button
          ref={buttonRef}
          type="button"
          onClick={onSchliessen}
          className="bg-brass-500 text-bar-950 font-semibold rounded-full px-6 py-2 hover:bg-brass-400 transition-colors"
        >
          {dict.belohnung.prost}
        </button>
      </div>
    </div>
  );
}
