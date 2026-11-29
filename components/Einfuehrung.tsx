"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { createClient } from "@/lib/supabase/client";
import GlassMarkerIcon from "@/components/GlassMarkerIcon";
import BeerMugIcon from "@/components/BeerMugIcon";

// Kurze Einführung für neue Besucher: 4 wischbare Karten über der Karte.
// - Erscheint beim ersten Öffnen der Karte (im Browser gemerkt), aber nicht
//   beim Einstieg über einen Link mit Sprungziel (?name=, ?lat=, ?osm=) -
//   dann beim nächsten normalen Besuch.
// - Über das Menü ("So funktioniert Tappy", /?einfuehrung=1) jederzeit wieder.
// - In der installierten App erst nach dem Startbildschirm.
// - Jederzeit überspringbar (Knopf oben, ✕, Tipp neben die Karte).

const MERKER = "tappy-einfuehrung-gesehen";
// Startbildschirm der installierten App läuft 1,9 s (globals.css)
const WARTEN_NACH_STARTBILD_MS = 1900;

function schonGesehen(): boolean {
  try {
    return localStorage.getItem(MERKER) === "1";
  } catch {
    return false;
  }
}

function merken() {
  try {
    localStorage.setItem(MERKER, "1");
  } catch {
    // privater Modus o. Ä. - dann eben beim nächsten Mal wieder
  }
}

// ---- Bilder (aus unseren eigenen Gläsern und Krügen gebaut) ----

// Karte 2: was du mit uns teilst
function BildTeilen() {
  const { dict } = useTranslation();
  const t = dict.einfuehrung;
  const punkte = [
    { zeichen: "🎛️", text: t.teilenGeschmack },
    { zeichen: "🍺", text: t.teilenBesuche },
    { zeichen: "⭐", text: t.teilenStammkneipe },
  ];
  return (
    <div className="flex items-start justify-center gap-4">
      {punkte.map((p) => (
        <div key={p.text} className="flex flex-col items-center gap-2 w-20">
          <span className="w-16 h-16 rounded-full bg-cream/95 border-4 border-brass-500 flex items-center justify-center text-2xl">
            {p.zeichen}
          </span>
          <span className="text-xs text-brass-400 leading-tight">{p.text}</span>
        </div>
      ))}
    </div>
  );
}

// Karte 3: leeres Glas wird eingeschenkt und bewertet
function BildEinschenken() {
  const { dict } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-end gap-4">
        <div className="flex flex-col items-center gap-1.5">
          <GlassMarkerIcon art="bier" gefuellt={false} size={52} />
          <span className="text-[11px] text-cream/60">{dict.einfuehrung.nochFrei}</span>
        </div>
        <span className="text-brass-500 text-2xl pb-8">→</span>
        <div className="flex flex-col items-center gap-1.5">
          <GlassMarkerIcon art="bier" gefuellt size={64} />
          <span className="text-[11px] text-brass-400">{dict.einfuehrung.beiTappy}</span>
        </div>
      </div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <BeerMugIcon key={n} gefuellt={n <= 4} size={24} />
        ))}
      </div>
    </div>
  );
}

// Karte 4: Bierdeckel mit zwei Reglern (wie im Geschmacksprofil)
function BildGeschmack() {
  const regler = [
    { links: "🍺", rechts: "🍸", wert: 0.3 },
    { links: "🛋️", rechts: "🎉", wert: 0.65 },
  ];
  return (
    <div className="w-40 h-40 rounded-full bg-cream/95 border-4 border-brass-500 shadow-lg flex flex-col items-center justify-center gap-4 px-5">
      {regler.map((r, i) => (
        <div key={i} className="w-full flex items-center gap-1.5">
          <span className="text-sm">{r.links}</span>
          <div className="relative flex-1 h-1.5 rounded-full bg-bar-700/40">
            <span
              className="absolute top-1/2 w-4 h-4 -mt-2 -ml-2 rounded-full bg-brass-500 border-2 border-bar-900"
              style={{ left: `${r.wert * 100}%` }}
            />
          </div>
          <span className="text-sm">{r.rechts}</span>
        </div>
      ))}
    </div>
  );
}

// Karte 5: zwei Gläser stoßen an
function BildProst() {
  return (
    <div className="relative flex items-end">
      <span className="-rotate-12 translate-x-2">
        <GlassMarkerIcon art="bier" gefuellt size={72} />
      </span>
      <span className="rotate-12 -translate-x-2 scale-x-[-1]">
        <GlassMarkerIcon art="bier" gefuellt size={72} />
      </span>
      <span className="absolute left-1/2 -top-6 -translate-x-1/2 text-2xl">✨</span>
    </div>
  );
}

const BILDER = [BildTeilen, BildEinschenken, BildGeschmack, BildProst];

export default function Einfuehrung() {
  const { dict } = useTranslation();
  const suchParameter = useSearchParams();
  const erzwungen = suchParameter?.get("einfuehrung") === "1";
  const [offen, setOffen] = useState(false);
  const [seite, setSeite] = useState(0);
  const [angemeldet, setAngemeldet] = useState(false);
  const leisteRef = useRef<HTMLDivElement>(null);

  // Platz 0 = Zielkarte (eigene Darstellung, siehe unten)
  const karten = [
    null,
    dict.einfuehrung.karte1,
    dict.einfuehrung.karte2,
    dict.einfuehrung.karte3,
    dict.einfuehrung.karte4,
  ];

  useEffect(() => {
    // Mit Sprungziel in der Adresse kommt jemand gezielt - nicht stören
    const mitSprungziel = ["name", "lat", "osm"].some((p) => suchParameter?.get(p));
    if (!erzwungen && (mitSprungziel || schonGesehen())) return;

    const app = window.matchMedia?.("(display-mode: standalone)").matches;
    const startbildLaeuft = app && !document.documentElement.classList.contains("startbild-gesehen");
    const timer = setTimeout(
      () => {
        setSeite(0);
        leisteRef.current?.scrollTo({ left: 0 });
        setOffen(true);
      },
      startbildLaeuft && !erzwungen ? WARTEN_NACH_STARTBILD_MS : 0
    );
    createClient()
      .auth.getSession()
      .then(({ data }) => setAngemeldet(!!data.session));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [erzwungen]);

  function schliessen() {
    merken();
    setOffen(false);
    // ?einfuehrung=1 aus der Adresse nehmen, damit Neuladen sie nicht erneut zeigt
    if (erzwungen) window.history.replaceState(null, "", "/");
  }

  function zuSeite(i: number) {
    const leiste = leisteRef.current;
    if (!leiste) return;
    leiste.scrollTo({ left: i * leiste.clientWidth, behavior: "smooth" });
  }

  if (!offen) return null;

  const letzte = seite === karten.length - 1;

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-bar-950/80 backdrop-blur-sm p-4"
      onClick={schliessen}
      role="dialog"
      aria-modal="true"
      aria-label={dict.einfuehrung.titel}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl border border-bar-700 bg-bar-900 text-cream shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 pt-3">
          <span className="text-xs uppercase tracking-wider text-brass-400/80">
            {dict.einfuehrung.titel}
          </span>
          <button
            type="button"
            onClick={schliessen}
            className="text-sm text-cream/70 hover:text-brass-400 px-2 py-1"
          >
            {dict.einfuehrung.ueberspringen} ✕
          </button>
        </div>

        <div
          ref={leisteRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setSeite(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* Erste Karte: nur das Ziel - in einer Sekunde erfasst */}
          <section
            className="w-full shrink-0 snap-center px-6 flex flex-col items-center justify-center text-center gap-5"
            aria-hidden={seite !== 0}
          >
            <GlassMarkerIcon art="bier" gefuellt size={64} />
            <p className="font-display text-[1.7rem] font-bold leading-tight text-brass-500">
              {dict.einfuehrung.ziel}
            </p>
          </section>
          {karten.slice(1).map((k, j) => {
            if (!k) return null;
            const i = j + 1;
            const Bild = BILDER[j];
            return (
              <section
                key={i}
                className="w-full shrink-0 snap-center px-6 pt-4 pb-2 flex flex-col items-center text-center"
                aria-hidden={i !== seite}
              >
                <div className="h-44 flex items-center justify-center">
                  <Bild />
                </div>
                <h2 className="font-display text-2xl font-bold text-brass-500 mt-2">
                  {k.ueberschrift}
                </h2>
                <p className="mt-2 text-[15px] leading-relaxed text-cream/85 min-h-[6.5rem]">
                  {k.text}
                </p>
              </section>
            );
          })}
        </div>

        <div className="flex justify-center gap-2 py-2">
          {karten.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => zuSeite(i)}
              aria-label={`${i + 1} / ${karten.length}`}
              className={`h-2 rounded-full transition-all ${
                i === seite ? "w-6 bg-brass-500" : "w-2 bg-bar-700"
              }`}
            />
          ))}
        </div>

        <div className="px-4 pb-4 pt-1 flex flex-col gap-2">
          {letzte ? (
            <>
              <Link
                href={angemeldet ? "/profil" : "/register"}
                onClick={merken}
                className="w-full text-center rounded-full bg-brass-500 text-bar-950 font-semibold py-3"
              >
                {angemeldet ? dict.einfuehrung.zumProfil : dict.einfuehrung.mitmachen}
              </Link>
              <button
                type="button"
                onClick={schliessen}
                className="w-full rounded-full border border-bar-700 text-cream py-3"
              >
                {dict.einfuehrung.umschauen}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => zuSeite(seite + 1)}
              className="w-full rounded-full bg-brass-500 text-bar-950 font-semibold py-3"
            >
              {dict.einfuehrung.naechsteRunde} 🍺
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
