"use client";

import { useEffect, useRef, useState } from "react";
import type { Kneipe } from "@/lib/types";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import KneipenListItem from "@/components/KneipenListItem";

type Stufe = "eingeklappt" | "halb" | "voll";
const STUFEN: Stufe[] = ["eingeklappt", "halb", "voll"];

const EINGEKLAPPT_HOEHE = 88;
const TAP_SCHWELLE_PX = 6;

export default function KneipenListeSheet({ kneipen }: { kneipen: Kneipe[] }) {
  const { dict } = useTranslation();
  const [stufe, setStufe] = useState<Stufe>(() =>
    kneipen.length === 0 ? "eingeklappt" : "halb"
  );
  const [containerHoehe, setContainerHoehe] = useState(0);
  const [ziehHoehe, setZiehHoehe] = useState<number | null>(null);
  const [jetzt, setJetzt] = useState<Date | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const ziehStart = useRef<{ y: number; hoehe: number } | null>(null);
  const vorherigeAnzahlRef = useRef(kneipen.length);

  useEffect(() => {
    setJetzt(new Date());
    const aktualisiereContainerHoehe = () =>
      setContainerHoehe(containerRef.current?.parentElement?.clientHeight ?? window.innerHeight);
    aktualisiereContainerHoehe();
    window.addEventListener("resize", aktualisiereContainerHoehe);
    return () => window.removeEventListener("resize", aktualisiereContainerHoehe);
  }, []);

  // Ohne Treffer nimmt die Liste sonst weiter die halbe Karte ein, nur um
  // "Keine Kneipen in diesem Bereich" zu zeigen - stattdessen unauffällig
  // eingeklappt bleiben. Der Nutzer kann sie trotzdem manuell hochziehen.
  useEffect(() => {
    if (kneipen.length === 0 && vorherigeAnzahlRef.current !== 0) {
      setStufe("eingeklappt");
    }
    vorherigeAnzahlRef.current = kneipen.length;
  }, [kneipen.length]);

  function hoeheFuerStufe(s: Stufe): number {
    if (s === "eingeklappt") return EINGEKLAPPT_HOEHE;
    if (s === "halb") return containerHoehe * 0.5;
    return containerHoehe * 0.88;
  }

  function naechsteStufe(): Stufe {
    const index = STUFEN.indexOf(stufe);
    return STUFEN[(index + 1) % STUFEN.length];
  }

  function naehesteStufeFuerHoehe(hoehe: number): Stufe {
    let beste: Stufe = "eingeklappt";
    let besterAbstand = Infinity;
    for (const s of STUFEN) {
      const abstand = Math.abs(hoeheFuerStufe(s) - hoehe);
      if (abstand < besterAbstand) {
        besterAbstand = abstand;
        beste = s;
      }
    }
    return beste;
  }

  function onPointerDown(e: React.PointerEvent) {
    ziehStart.current = { y: e.clientY, hoehe: hoeheFuerStufe(stufe) };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!ziehStart.current) return;
    const delta = ziehStart.current.y - e.clientY;
    const neueHoehe = ziehStart.current.hoehe + delta;
    const min = hoeheFuerStufe("eingeklappt");
    const max = hoeheFuerStufe("voll");
    setZiehHoehe(Math.min(max, Math.max(min, neueHoehe)));
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!ziehStart.current) return;
    const bewegung = Math.abs(ziehStart.current.y - e.clientY);
    if (bewegung < TAP_SCHWELLE_PX) {
      setStufe(naechsteStufe());
    } else if (ziehHoehe !== null) {
      setStufe(naehesteStufeFuerHoehe(ziehHoehe));
    }
    ziehStart.current = null;
    setZiehHoehe(null);
  }

  const aktuelleHoehe = ziehHoehe ?? (containerHoehe ? hoeheFuerStufe(stufe) : EINGEKLAPPT_HOEHE);

  return (
    <div
      ref={containerRef}
      className="absolute inset-x-0 bottom-0 z-[1000] bg-bar-900 border-t border-bar-700 rounded-t-2xl shadow-[0_-4px_16px_rgba(0,0,0,0.35)] flex flex-col"
      style={{
        height: aktuelleHoehe,
        transition: ziehHoehe === null ? "height 0.2s ease-out" : "none",
      }}
    >
      <button
        type="button"
        aria-label={dict.kneipenListe.griffBeschriftung}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className="w-full py-2.5 flex flex-col items-center gap-1.5 shrink-0 touch-none cursor-pointer"
      >
        <span className="w-10 h-1.5 rounded-full bg-bar-700" />
        <span className="text-xs text-cream/80">
          {kneipen.length > 0
            ? `${kneipen.length} ${
                kneipen.length === 1
                  ? dict.kneipenListe.kneipeEinzahl
                  : dict.kneipenListe.kneipenMehrzahl
              } ${dict.kneipenListe.imBereich}`
            : dict.kneipenListe.keineKneipenImBereich}
        </span>
      </button>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {jetzt &&
          kneipen.map((kneipe) => (
            <KneipenListItem key={kneipe.id} kneipe={kneipe} jetzt={jetzt} />
          ))}
      </div>
    </div>
  );
}
