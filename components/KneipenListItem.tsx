"use client";

import Link from "next/link";
import type { Kneipe } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { berechneOeffnungsstatus } from "@/lib/oeffnungszeiten";
import BeerMugIcon from "@/components/BeerMugIcon";
import UhrUnbekanntIcon from "@/components/UhrUnbekanntIcon";
import GlassMarkerIcon, {
  glasArtFuerKneipentyp,
} from "@/components/GlassMarkerIcon";
import { alleKneipentypen } from "@/lib/kneipentypen";

export default function KneipenListItem({
  kneipe,
  jetzt,
}: {
  kneipe: Kneipe;
  jetzt: Date;
}) {
  const { dict } = useTranslation();
  const status = berechneOeffnungsstatus(kneipe.oeffnungszeiten, jetzt);

  return (
    <Link
      href={`/kneipen/${kneipe.id}`}
      className="flex gap-3 p-3 rounded-xl hover:bg-bar-800 transition-colors"
    >
      <div className="w-20 h-20 shrink-0 rounded-lg overflow-hidden bg-bar-800 border border-bar-700 flex items-center justify-center">
        {kneipe.titelfoto_url ? (
          <img
            src={kneipe.titelfoto_url}
            alt=""
            className="w-full h-full object-cover"
          />
        ) : (
          <GlassMarkerIcon
            art={glasArtFuerKneipentyp(kneipe.kneipentyp)}
            gefuellt
            size={30}
          />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="font-display font-semibold text-base truncate">
          {kneipe.name}
        </div>
        <div className="text-xs mb-1 flex items-center gap-1.5">
          {kneipe.anzahl_bewertungen ? (
            <>
              <BeerMugIcon gefuellt size={12} />
              {kneipe.durchschnitts_rating?.toFixed(1)} (
              {kneipe.anzahl_bewertungen})
            </>
          ) : (
            dict.map.keineBewertungen
          )}
        </div>
        <div className="text-xs opacity-80 flex items-center gap-2 flex-wrap">
          <span
            className={
              status.offen
                ? "bg-felt/30 border border-felt text-cream rounded-full px-2 py-0.5"
                : status.unbekannt
                  ? "bg-bar-700/50 border border-bar-700 text-cream/70 rounded-full px-2 py-0.5 inline-flex items-center gap-1"
                  : "bg-warn/15 border border-warn/50 text-cream rounded-full px-2 py-0.5"
            }
          >
            {!status.offen && status.unbekannt && <UhrUnbekanntIcon size={13} />}
            {status.offen
              ? dict.kneipenListe.offenBadge
              : status.unbekannt
                ? dict.kneipenListe.unbekanntBadge
                : dict.kneipenListe.geschlossenBadge}
          </span>
          <span>
            {alleKneipentypen(kneipe)
              .map((t) => dict.optionen.kneipentyp[t])
              .join(" · ")}
          </span>
          <span>{kneipe.preisklasse}</span>
        </div>
        {kneipe.adresse && (
          <div className="text-xs opacity-60 truncate mt-1">{kneipe.adresse}</div>
        )}
      </div>
    </Link>
  );
}
