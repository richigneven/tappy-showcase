"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

// Konto selbst löschen (Pflicht für die App Stores). Der Nutzer wählt, ob
// seine Bewertungen mitgelöscht oder ohne Namen behalten werden. Die
// eigentliche Arbeit macht die Datenbank-Funktion konto_loeschen
// (supabase/migration_konto_loeschen.sql).
export default function KontoLoeschen({ userId }: { userId: string }) {
  const supabase = createClient();
  const { dict } = useTranslation();
  const t = dict.kontoLoeschen;

  const [offen, setOffen] = useState(false);
  const [bewertungenLoeschen, setBewertungenLoeschen] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function loeschen() {
    setLaeuft(true);
    setFehler(null);

    // Profilbild zuerst über die Storage-API entfernen (direktes Löschen
    // in der Datenbank lässt Supabase nicht zu). Fehler hier sind nicht
    // schlimm - dann bleibt höchstens eine verwaiste Bilddatei.
    const { data: dateien } = await supabase.storage.from("avatars").list(userId);
    if (dateien && dateien.length > 0) {
      await supabase.storage
        .from("avatars")
        .remove(dateien.map((d) => `${userId}/${d.name}`));
    }

    const { error } = await supabase.rpc("konto_loeschen", {
      bewertungen_loeschen: bewertungenLoeschen,
    });

    if (error) {
      setFehler(`${t.fehler} (${error.message})`);
      setLaeuft(false);
      return;
    }

    await supabase.auth.signOut();
    window.location.href = "/";
  }

  if (!offen) {
    return (
      <button
        type="button"
        onClick={() => setOffen(true)}
        className="text-sm text-cream/60 underline"
      >
        {t.knopf}
      </button>
    );
  }

  return (
    <div className="bg-bar-800 border border-warn/60 rounded-lg p-4 text-sm">
      <h2 className="font-semibold text-warn mb-2">{t.titel}</h2>
      <p className="opacity-80 mb-3">{t.erklaerung}</p>

      <fieldset className="space-y-2 mb-4">
        <legend className="font-semibold mb-1">{t.bewertungenFrage}</legend>
        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="radio"
            name="bewertungen"
            className="mt-1 accent-brass-500"
            checked={!bewertungenLoeschen}
            onChange={() => setBewertungenLoeschen(false)}
          />
          <span>{t.bewertungenBehalten}</span>
        </label>
        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="radio"
            name="bewertungen"
            className="mt-1 accent-brass-500"
            checked={bewertungenLoeschen}
            onChange={() => setBewertungenLoeschen(true)}
          />
          <span>{t.bewertungenMitloeschen}</span>
        </label>
      </fieldset>

      <p className="text-xs opacity-70 mb-4">{t.kneipenBleiben}</p>

      {fehler && <p className="text-warn text-xs mb-3">{fehler}</p>}

      <div className="flex flex-wrap gap-3 items-center">
        <button
          type="button"
          onClick={loeschen}
          disabled={laeuft}
          className="bg-warn text-cream font-semibold px-4 py-2 rounded-lg disabled:opacity-60"
        >
          {laeuft ? t.laeuft : t.endgueltig}
        </button>
        <button
          type="button"
          onClick={() => setOffen(false)}
          disabled={laeuft}
          className="underline opacity-70"
        >
          {t.abbrechen}
        </button>
      </div>
    </div>
  );
}
