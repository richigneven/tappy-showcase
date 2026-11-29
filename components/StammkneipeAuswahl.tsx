"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

export type StammkneipeWert = { id: string; name: string; adresse: string | null };

// Wie lange nach dem letzten Tastendruck gesucht wird
const SUCH_VERZOEGERUNG_MS = 300;
const MIN_ZEICHEN = 2;

// Sucht eine eingetragene Tappy-Kneipe per Name. Speichert nicht selbst,
// sondern meldet die Auswahl an ProfilForm.
export default function StammkneipeAuswahl({
  wert,
  onChange,
}: {
  wert: StammkneipeWert | null;
  onChange: (neu: StammkneipeWert | null) => void;
}) {
  const { dict } = useTranslation();
  const [suchtext, setSuchtext] = useState("");
  const [treffer, setTreffer] = useState<StammkneipeWert[] | null>(null);

  useEffect(() => {
    const text = suchtext.trim();
    if (text.length < MIN_ZEICHEN) {
      setTreffer(null);
      return;
    }
    let abgebrochen = false;
    const timer = setTimeout(async () => {
      // Platzhalter-Zeichen von ilike entschärfen, damit "%" nicht alles findet
      const muster = `%${text.replace(/[%_\\]/g, (z) => `\\${z}`)}%`;
      const { data } = await createClient()
        .from("kneipen")
        .select("id, name, adresse")
        .ilike("name", muster)
        .order("name")
        .limit(8);
      if (!abgebrochen) setTreffer(data ?? []);
    }, SUCH_VERZOEGERUNG_MS);
    return () => {
      abgebrochen = true;
      clearTimeout(timer);
    };
  }, [suchtext]);

  if (wert) {
    return (
      <div className="flex items-center justify-between gap-3 bg-bar-900 border border-bar-700 rounded-lg px-3 py-2">
        <div className="min-w-0">
          <div className="font-semibold text-brass-400 truncate">{wert.name}</div>
          {wert.adresse && (
            <div className="text-xs opacity-70 truncate">{wert.adresse}</div>
          )}
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-xs text-cream/70 underline shrink-0"
        >
          {dict.profil.stammkneipeEntfernen}
        </button>
      </div>
    );
  }

  return (
    <div>
      <input
        type="search"
        value={suchtext}
        onChange={(e) => setSuchtext(e.target.value)}
        placeholder={dict.profil.stammkneipeSuchen}
        className="w-full bg-bar-900 border border-bar-700 rounded-lg px-3 py-2 text-sm focus-visible:border-brass-500"
      />
      {treffer && treffer.length === 0 && (
        <p className="text-xs opacity-70 mt-2">{dict.profil.stammkneipeKeineTreffer}</p>
      )}
      {treffer && treffer.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {treffer.map((k) => (
            <li key={k.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(k);
                  setSuchtext("");
                  setTreffer(null);
                }}
                className="w-full text-left bg-bar-900 border border-bar-700 rounded-lg px-3 py-2 hover:border-brass-500 transition-colors"
              >
                <span className="block text-sm font-semibold">{k.name}</span>
                {k.adresse && (
                  <span className="block text-xs opacity-70">{k.adresse}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
