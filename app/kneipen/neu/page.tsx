"use client";

import { useEffect, useState } from "react";
import KneipeForm from "@/components/KneipeForm";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import type { Kneipe, Kneipentyp, Oeffnungszeiten } from "@/lib/types";

export default function NeueKneipePage() {
  const { dict } = useTranslation();
  const [bereit, setBereit] = useState(false);
  const [ausOsm, setAusOsm] = useState(false);
  const [initialData, setInitialData] = useState<Partial<Kneipe> | undefined>();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const osmName = params.get("osmName");
    const osmLat = params.get("osmLat");
    const osmLng = params.get("osmLng");

    // Auch ohne Namen übernehmen wir zumindest die Position - etwa wenn der
    // Nutzer die Kneipe anlegt, ohne dass die OSM-Details laden konnten.
    if (osmName || (osmLat && osmLng)) {
      const osmOeffnungszeitenRaw = params.get("osmOeffnungszeiten");
      let oeffnungszeiten: Oeffnungszeiten | undefined;
      if (osmOeffnungszeitenRaw) {
        try {
          oeffnungszeiten = JSON.parse(osmOeffnungszeitenRaw);
        } catch {
          // Ungültiges JSON - lieber ohne Vorbefüllung als kaputte Daten übernehmen.
        }
      }

      setInitialData({
        name: osmName ?? "",
        adresse: params.get("osmAdresse") ?? "",
        lat: osmLat ? Number(osmLat) : undefined,
        lng: osmLng ? Number(osmLng) : undefined,
        kneipentyp: (params.get("osmTyp") as Kneipentyp) ?? undefined,
        webseite: params.get("osmWebseite") ?? undefined,
        instagram: params.get("osmInstagram") ?? undefined,
        oeffnungszeiten,
        // nur gültige OSM-IDs übernehmen ("osm-123", "osm-way-123")
        osm_id: /^osm-(?:(?:way|relation)-)?\d+$/.test(params.get("osmId") ?? "")
          ? params.get("osmId")
          : null,
      });
      setAusOsm(!!osmName);
    }

    setBereit(true);
  }, []);

  if (!bereit) return null;

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.kneipeNeu.titel}
      </h1>
      <p className="text-sm opacity-80 mb-6">
        {dict.kneipeNeu.beschreibungstext}
        {ausOsm && ` ${dict.kneipeNeu.osmHinweis}`}
      </p>
      <KneipeForm modus="neu" initialData={initialData} />
    </div>
  );
}
