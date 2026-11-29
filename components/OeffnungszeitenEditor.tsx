"use client";

import { useTranslation } from "@/lib/i18n/LocaleProvider";
import type { Oeffnungszeiten, Oeffnungstag } from "@/lib/types";
import { istTagBekannt } from "@/lib/oeffnungszeiten";

const TAGE = [
  "montag",
  "dienstag",
  "mittwoch",
  "donnerstag",
  "freitag",
  "samstag",
  "sonntag",
] as const;

type Tag = (typeof TAGE)[number];
type TagZustand = "unbekannt" | "geoeffnet" | "geschlossen";

// Jeder Tag startet als "unbekannt". Es gibt bewusst keine vorbefüllten
// Uhrzeiten mehr: Früher stand überall 17:00-23:00 drin, und sobald man an
// einem Tag etwas änderte, wurde der Platzhalter als echte Angabe
// gespeichert - offene Kneipen erschienen dadurch fälschlich als geschlossen.
function zustandVon(tag: Oeffnungstag | undefined): TagZustand {
  if (!tag) return "unbekannt";
  return tag.geschlossen ? "geschlossen" : "geoeffnet";
}

export default function OeffnungszeitenEditor({
  value,
  onChange,
}: {
  value: Oeffnungszeiten;
  onChange: (neu: Oeffnungszeiten) => void;
}) {
  const { dict } = useTranslation();

  function tagSetzen(tag: Tag, neu: Oeffnungstag | undefined) {
    const kopie = { ...value };
    if (neu) kopie[tag] = neu;
    else delete kopie[tag];
    onChange(kopie);
  }

  function zustandAendern(tag: Tag, zustand: TagZustand) {
    if (zustand === "unbekannt") tagSetzen(tag, undefined);
    else if (zustand === "geschlossen") tagSetzen(tag, { geschlossen: true });
    else tagSetzen(tag, { geschlossen: false, von: value[tag]?.von, bis: value[tag]?.bis });
  }

  function fuerAlleUebernehmen(vorlage: Oeffnungstag) {
    const neu: Oeffnungszeiten = {};
    TAGE.forEach((t) => {
      neu[t] = { ...vorlage };
    });
    onChange(neu);
  }

  const zustandsOptionen: { wert: TagZustand; label: string }[] = [
    { wert: "unbekannt", label: dict.oeffnungszeiten.unbekannt },
    { wert: "geoeffnet", label: dict.oeffnungszeiten.geoeffnet },
    { wert: "geschlossen", label: dict.oeffnungszeiten.geschlossen },
  ];

  return (
    <div className="flex flex-col gap-2">
      {TAGE.map((tag) => {
        const eintrag = value[tag];
        const zustand = zustandVon(eintrag);

        return (
          <div key={tag} className="flex items-center gap-2 text-sm flex-wrap">
            <span className="w-24 shrink-0 opacity-80">
              {dict.oeffnungszeiten[tag]}
            </span>

            <select
              value={zustand}
              onChange={(e) => zustandAendern(tag, e.target.value as TagZustand)}
              className="bg-bar-800 border border-bar-700 rounded px-2 py-1 text-xs"
            >
              {zustandsOptionen.map((o) => (
                <option key={o.wert} value={o.wert}>
                  {o.label}
                </option>
              ))}
            </select>

            {zustand === "geoeffnet" && eintrag && (
              <>
                <input
                  type="time"
                  value={eintrag.von ?? ""}
                  onChange={(e) =>
                    tagSetzen(tag, { ...eintrag, von: e.target.value || undefined })
                  }
                  className="bg-bar-800 border border-bar-700 rounded px-2 py-1 text-xs"
                />
                <span className="opacity-50">–</span>
                <input
                  type="time"
                  value={eintrag.bis ?? ""}
                  onChange={(e) =>
                    tagSetzen(tag, { ...eintrag, bis: e.target.value || undefined })
                  }
                  className="bg-bar-800 border border-bar-700 rounded px-2 py-1 text-xs"
                />
              </>
            )}

            {/* Übernehmen erst anbieten, wenn der Tag vollständig ist */}
            {tag === "montag" && istTagBekannt(eintrag) && (
              <button
                type="button"
                onClick={() => fuerAlleUebernehmen(eintrag)}
                className="text-xs text-brass-400 underline"
              >
                {dict.oeffnungszeiten.fuerAlleTageUebernehmen}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
