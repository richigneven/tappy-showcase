"use client";

import { useState } from "react";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import CheckinKnopf from "@/components/CheckinKnopf";

// Detailseite: "Bin hier"-Knopf plus Gesamtzahl der Check-ins, die nach dem
// eigenen Check-in sofort mitzählt. anzahl = null, wenn die Zahl nicht
// geladen werden konnte (z. B. Migration noch nicht eingespielt).
export default function CheckinBereich({
  kneipeId,
  osmId,
  lat,
  lng,
  anzahl: anfangsAnzahl,
}: {
  kneipeId: string;
  osmId: string | null;
  lat: number;
  lng: number;
  anzahl: number | null;
}) {
  const { dict, locale } = useTranslation();
  const [anzahl, setAnzahl] = useState(anfangsAnzahl);

  return (
    <div className="flex flex-wrap items-start gap-3 mb-6">
      <CheckinKnopf
        kneipeId={kneipeId}
        osmId={osmId}
        lat={lat}
        lng={lng}
        onEingecheckt={() => setAnzahl((a) => (a ?? 0) + 1)}
      />
      {anzahl != null && anzahl > 0 && (
        <span className="text-sm opacity-80 mt-2 tabular-nums">
          🍺 {anzahl.toLocaleString(locale === "en" ? "en-GB" : "de-DE")}{" "}
          {anzahl === 1 ? dict.checkin.anzahlEinzahl : dict.checkin.anzahlMehrzahl}
        </span>
      )}
    </div>
  );
}
