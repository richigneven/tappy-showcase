"use client";

import dynamic from "next/dynamic";
import type { Kneipe } from "@/lib/types";
import type { KartenBounds, KneipenZiel, OrtZiel } from "@/lib/kartenBounds";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import TappyLadeSymbol from "@/components/TappyLadeSymbol";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <MapLoadingText />,
});

function MapLoadingText() {
  const { dict } = useTranslation();
  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-3 text-brass-400">
      <TappyLadeSymbol />
      <span>{dict.map.ladeText}</span>
    </div>
  );
}

export default function MapLoader({
  kneipen,
  gefilterteKneipen,
  onBoundsChange,
  ortZiel,
  kneipenZiel,
}: {
  kneipen: Kneipe[];
  gefilterteKneipen?: Kneipe[];
  onBoundsChange?: (bounds: KartenBounds) => void;
  ortZiel?: OrtZiel | null;
  kneipenZiel?: KneipenZiel | null;
}) {
  return (
    <MapView
      kneipen={kneipen}
      gefilterteKneipen={gefilterteKneipen}
      onBoundsChange={onBoundsChange}
      ortZiel={ortZiel}
      kneipenZiel={kneipenZiel}
    />
  );
}
