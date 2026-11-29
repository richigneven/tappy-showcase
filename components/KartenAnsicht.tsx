"use client";

import { useMemo, useState } from "react";
import type { Annehmlichkeit, EntertainmentOption, Kneipe, Kneipentyp } from "@/lib/types";
import { berechneOeffnungsstatus, erfuelltOeffnungsfilter, type OeffnungsFilter } from "@/lib/oeffnungszeiten";
import {
  kneipeInBounds,
  type KartenBounds,
  type KneipenZiel,
  type KneipenZielAuswahl,
  type OrtZiel,
} from "@/lib/kartenBounds";
import MapLoader from "@/components/MapLoader";
import KneipenFilterleiste from "@/components/KneipenFilterleiste";
import KneipenListeSheet from "@/components/KneipenListeSheet";
import Einfuehrung from "@/components/Einfuehrung";
import { alleKneipentypen } from "@/lib/kneipentypen";
import { suchform } from "@/lib/suchform";

export default function KartenAnsicht({ kneipen }: { kneipen: Kneipe[] }) {
  const [jetzt] = useState(() => new Date());
  const [suchtext, setSuchtext] = useState("");
  const [oeffnungsFilter, setOeffnungsFilter] = useState<OeffnungsFilter | null>(null);
  const [kneipentypFilter, setKneipentypFilter] = useState<Set<Kneipentyp>>(new Set());
  const [annehmlichkeitenFilter, setAnnehmlichkeitenFilter] = useState<Set<Annehmlichkeit>>(
    new Set()
  );
  const [snacksFilter, setSnacksFilter] = useState(false);
  const [entertainmentFilter, setEntertainmentFilter] = useState(false);
  const [entertainmentOptionenFilter, setEntertainmentOptionenFilter] = useState<
    Set<EntertainmentOption>
  >(new Set());
  const [bounds, setBounds] = useState<KartenBounds | null>(null);
  const [ortZiel, setOrtZiel] = useState<OrtZiel | null>(null);

  const [kneipenZiel, setKneipenZiel] = useState<KneipenZiel | null>(null);

  function handleKneipeGewaehlt(ziel: KneipenZielAuswahl) {
    setKneipenZiel((vorher) => ({ ...ziel, nonce: (vorher?.nonce ?? 0) + 1 }) as KneipenZiel);
  }

  const kartenMitte = useMemo(
    () =>
      bounds
        ? { lat: (bounds.north + bounds.south) / 2, lng: (bounds.east + bounds.west) / 2 }
        : null,
    [bounds]
  );

  function handleOrtGefunden(ziel: Omit<OrtZiel, "nonce">) {
    setOrtZiel((vorher) => ({ ...ziel, nonce: (vorher?.nonce ?? 0) + 1 }));
  }

  const gefilterteKneipen = useMemo(() => {
    const suchtextNormalisiert = suchform(suchtext.trim());

    return kneipen.filter((k) => {
      if (suchtextNormalisiert) {
        const treffer =
          suchform(k.name).includes(suchtextNormalisiert) ||
          suchform(k.adresse ?? "").includes(suchtextNormalisiert);
        if (!treffer) return false;
      }
      if (oeffnungsFilter) {
        const status = berechneOeffnungsstatus(k.oeffnungszeiten, jetzt);
        if (!erfuelltOeffnungsfilter(status, oeffnungsFilter)) return false;
      }
      // Eine Kneipe passt, wenn einer ihrer Typen gewählt ist
      if (
        kneipentypFilter.size > 0 &&
        !alleKneipentypen(k).some((t) => kneipentypFilter.has(t))
      ) {
        return false;
      }
      // Mehrfachauswahl bei Annehmlichkeiten ist ein "oder": mindestens eine der
      // gewählten Annehmlichkeiten muss vorhanden sein, nicht alle.
      if (
        annehmlichkeitenFilter.size > 0 &&
        !k.annehmlichkeiten.some((a) => annehmlichkeitenFilter.has(a))
      ) {
        return false;
      }
      if (snacksFilter && !k.snacks_vorhanden) return false;
      if (entertainmentFilter && !k.entertainment_vorhanden) return false;
      if (
        entertainmentOptionenFilter.size > 0 &&
        !k.entertainment_optionen.some((o) => entertainmentOptionenFilter.has(o))
      ) {
        return false;
      }
      return true;
    });
  }, [
    kneipen,
    suchtext,
    oeffnungsFilter,
    kneipentypFilter,
    annehmlichkeitenFilter,
    snacksFilter,
    entertainmentFilter,
    entertainmentOptionenFilter,
    jetzt,
  ]);

  const sichtbareKneipen = useMemo(
    () => gefilterteKneipen.filter((k) => kneipeInBounds(k, bounds)),
    [gefilterteKneipen, bounds]
  );

  return (
    <div className="h-full relative">
      <MapLoader
        kneipen={kneipen}
        gefilterteKneipen={gefilterteKneipen}
        onBoundsChange={setBounds}
        ortZiel={ortZiel}
        kneipenZiel={kneipenZiel}
      />
      <KneipenFilterleiste
        suchtext={suchtext}
        onSuchtextChange={setSuchtext}
        onOrtGefunden={handleOrtGefunden}
        kneipen={kneipen}
        kartenMitte={kartenMitte}
        onKneipeGewaehlt={handleKneipeGewaehlt}
        oeffnungsFilter={oeffnungsFilter}
        onOeffnungsFilterChange={setOeffnungsFilter}
        kneipentypFilter={kneipentypFilter}
        onKneipentypFilterChange={setKneipentypFilter}
        annehmlichkeitenFilter={annehmlichkeitenFilter}
        onAnnehmlichkeitenFilterChange={setAnnehmlichkeitenFilter}
        snacksFilter={snacksFilter}
        onSnacksFilterChange={setSnacksFilter}
        entertainmentFilter={entertainmentFilter}
        onEntertainmentFilterChange={setEntertainmentFilter}
        entertainmentOptionenFilter={entertainmentOptionenFilter}
        onEntertainmentOptionenFilterChange={setEntertainmentOptionenFilter}
      />
      <KneipenListeSheet kneipen={sichtbareKneipen} />
      <Einfuehrung />
    </div>
  );
}
