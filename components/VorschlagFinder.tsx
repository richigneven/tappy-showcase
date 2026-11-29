"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import {
  geschmackAusProfil,
  istGeschmackEingerichtet,
  REGLER_MITTE,
} from "@/lib/geschmack";
import { kneipenAchsen } from "@/lib/klassifizierung";
import { ohneVorhandeneKneipen } from "@/lib/osm";
import {
  ABLEHN_GRUENDE,
  alterungsFaktor,
  formatiereEntfernung,
  gelernterGeschmack,
  GEWICHT,
  istNochGesperrt,
  kandidatFuerKlassifizierung,
  signalAusRueckmeldung,
  signaleAusCheckins,
  sortiereVorschlaege,
  VORSCHLAG_VERSION,
  waehleVorschlag,
  type Besuch,
  type Kandidat,
  type LernSignal,
  type OsmKandidat,
  type Vorschlag,
} from "@/lib/vorschlaege";
import type {
  AblehnGrund,
  CheckinStimmung,
  Geschmack,
  Kneipe,
  Kneipentyp,
  Profile,
  VorschlagFeedback,
} from "@/lib/types";
import { alsGezeigtMerken, zuletztGezeigtLaden } from "@/lib/zuletztGezeigt";
import BeerMugIcon from "@/components/BeerMugIcon";
import RouteButton from "@/components/RouteButton";
import TappyLadeSymbol from "@/components/TappyLadeSymbol";
import GeschmackEditor from "@/components/GeschmackEditor";

// Wenn der Standort fehlt (abgelehnt, kein GPS): rund um Berlin suchen
const STANDARD_STANDORT = { lat: 52.52, lng: 13.405 };
const STANDORT_TIMEOUT_MS = 8000;
// Suchbereich um den Standort: ca. 3,3 km in jede Richtung (Mitteleuropa).
// Ist dort gar nichts, einmal auf das Dreifache erweitern.
const SUCHRADIUS = { lat: 0.03, lng: 0.045 };
const ERWEITERUNG = 3;
const MAX_OSM_KANDIDATEN = 500;

type Standort = { lat: number; lng: number };

type Lernstand = {
  userId: string | null;
  eingerichtet: boolean;
  // Gespeicherte Regler (ohne Gelerntes); null = nicht eingerichtet
  basis: Geschmack | null;
  // Regler + alle Lern-Signale verrechnet (siehe berechneGeschmack)
  geschmack: Geschmack | null;
  signale: LernSignal[];
  // Nie wieder vorschlagen: Daumen runter, schlecht bewertet, Stammkneipe
  ausgeschlossen: Set<string>;
  // Schon bekannt (gemocht/bewertet): leicht abwerten, Neues entdecken
  bekannt: Set<string>;
};

function standortHolen(): Promise<Standort | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { maximumAge: 5 * 60 * 1000, timeout: STANDORT_TIMEOUT_MS }
    );
  });
}

async function ladeLernstand(supabase: SupabaseClient): Promise<Lernstand> {
  const leer: Lernstand = {
    userId: null,
    eingerichtet: false,
    basis: null,
    geschmack: null,
    signale: [],
    ausgeschlossen: new Set(),
    bekannt: new Set(),
  };
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return leer;

  const [{ data: profil }, { data: feedback }, { data: bewertungen }] = await Promise.all([
    // Eigenes Profil mit Geschmack (migration_profil_privat.sql)
    supabase.rpc("eigenes_profil").maybeSingle<Profile>(),
    // Fehlt die Tabelle noch (Migration nicht eingespielt), kommt ein Fehler
    // und data bleibt leer - Vorschläge funktionieren dann ohne Lernen.
    supabase
      .from("vorschlag_feedback")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("bewertungen")
      .select("rating, created_at, kneipen(*)")
      .eq("user_id", user.id),
  ]);
  const jetzt = new Date();

  const signale: LernSignal[] = [];
  const ausgeschlossen = new Set<string>();
  const bekannt = new Set<string>();

  // Schritt 5: Daumen hoch/runter - ältere zählen weniger, mit Gründen
  // lernt nur die genannte Achse, "Eher nicht" sperrt nur eine Zeit lang
  for (const f of (feedback ?? []) as VorschlagFeedback[]) {
    const schluessel = f.kneipe_id ? `tappy:${f.kneipe_id}` : `osm:${f.osm_id}`;
    const signal = signalAusRueckmeldung(f, jetzt);
    if (signal) signale.push(signal);
    if (f.gefallen) bekannt.add(schluessel);
    else if (istNochGesperrt(f, jetzt)) ausgeschlossen.add(schluessel);
  }

  // Schritt 6: eigene Bewertungen
  for (const b of (bewertungen ?? []) as unknown as {
    rating: number;
    created_at: string;
    kneipen: Kneipe | null;
  }[]) {
    if (!b.kneipen) continue;
    const schluessel = `tappy:${b.kneipen.id}`;
    const gewicht =
      b.rating >= 5
        ? GEWICHT.bewertung5
        : b.rating === 4
          ? GEWICHT.bewertung4
          : b.rating <= 2
            ? GEWICHT.bewertungSchlecht
            : 0;
    if (gewicht !== 0) {
      signale.push({
        achsen: kneipenAchsen(b.kneipen),
        gewicht: gewicht * alterungsFaktor(b.created_at, jetzt),
      });
    }
    if (b.rating <= 2) ausgeschlossen.add(schluessel);
    else bekannt.add(schluessel);
  }

  // Schritt 6: Stammkneipe - "mehr wie diese", sie selbst kennt man ja
  if (profil?.stammkneipe_id) {
    const { data: stamm } = await supabase
      .from("kneipen")
      .select("*")
      .eq("id", profil.stammkneipe_id)
      .single();
    if (stamm) {
      signale.push({ achsen: kneipenAchsen(stamm as Kneipe), gewicht: GEWICHT.stammkneipe });
      ausgeschlossen.add(`tappy:${stamm.id}`);
    }
  }

  // Check-ins: Wo man hingeht, gefällt es einem offenbar. Fehlt die
  // Tabelle (Migration nicht eingespielt), bleibt data leer.
  const { data: checkins } = await supabase
    .from("checkins")
    .select("kneipe_id, osm_id, stimmung, created_at, kneipen(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(500);
  const checkinZeilen = (checkins ?? []) as unknown as {
    kneipe_id: string | null;
    osm_id: string | null;
    stimmung: CheckinStimmung | null;
    created_at: string;
    kneipen: Kneipe | null;
  }[];
  // Für leere Gläser nur den Typ nachschlagen - mehr ist dort nicht bekannt
  const osmIds = Array.from(
    new Set(checkinZeilen.filter((c) => !c.kneipen && c.osm_id).map((c) => c.osm_id as string))
  );
  const osmTypen = new Map<string, Kneipentyp>();
  if (osmIds.length > 0) {
    const { data: osm } = await supabase
      .from("osm_kneipen")
      .select("osm_id, kneipentyp")
      .in("osm_id", osmIds);
    for (const o of osm ?? []) osmTypen.set(o.osm_id, o.kneipentyp as Kneipentyp);
  }
  const besuche: Besuch[] = [];
  for (const c of checkinZeilen) {
    const kneipentyp = c.osm_id ? osmTypen.get(c.osm_id) : undefined;
    const achsen = c.kneipen
      ? kneipenAchsen(c.kneipen)
      : kneipentyp
        ? kneipenAchsen({ kneipentyp })
        : null;
    if (!achsen) continue;
    const schluessel = c.kneipen ? `tappy:${c.kneipen.id}` : `osm:${c.osm_id}`;
    besuche.push({ schluessel, achsen, zeit: c.created_at, stimmung: c.stimmung });
    // Schon besucht: leicht abwerten, Neues entdecken (nicht ausschließen)
    bekannt.add(schluessel);
  }
  signale.push(...signaleAusCheckins(besuche, jetzt));

  const eingerichtet = istGeschmackEingerichtet(profil);
  const basis = eingerichtet ? geschmackAusProfil(profil) : null;

  return {
    userId: user.id,
    eingerichtet,
    basis,
    geschmack: berechneGeschmack(basis, signale),
    signale,
    ausgeschlossen,
    bekannt,
  };
}

// Ohne Regler, aber mit Rückmeldungen: von der Mitte aus lernen. Ganz ohne
// beides: null, dann zählen nur Nähe und Bewertungen.
function berechneGeschmack(basis: Geschmack | null, signale: LernSignal[]): Geschmack | null {
  if (basis) return gelernterGeschmack(basis, signale);
  if (signale.length === 0) return null;
  const mitte: Geschmack = {
    regler: {
      getraenk: REGLER_MITTE,
      budget: REGLER_MITTE,
      stimmung: REGLER_MITTE,
      beschaeftigung: REGLER_MITTE,
      szene: REGLER_MITTE,
    },
    muss: [],
  };
  return gelernterGeschmack(mitte, signale);
}

async function ladeKandidaten(
  supabase: SupabaseClient,
  standort: Standort,
  faktor: number
): Promise<Kandidat[]> {
  const grenzen = {
    south: standort.lat - SUCHRADIUS.lat * faktor,
    north: standort.lat + SUCHRADIUS.lat * faktor,
    west: standort.lng - SUCHRADIUS.lng * faktor,
    east: standort.lng + SUCHRADIUS.lng * faktor,
  };

  const [{ data: tappy, error: tappyFehler }, { data: osm }] = await Promise.all([
    supabase
      .from("kneipen")
      .select("*, bewertungen(rating)")
      .gte("lat", grenzen.south)
      .lte("lat", grenzen.north)
      .gte("lng", grenzen.west)
      .lte("lng", grenzen.east),
    supabase
      .from("osm_kneipen")
      .select("osm_id, name, kneipentyp, adresse, lat, lng")
      .gte("lat", grenzen.south)
      .lte("lat", grenzen.north)
      .gte("lng", grenzen.west)
      .lte("lng", grenzen.east)
      .limit(MAX_OSM_KANDIDATEN),
  ]);
  if (tappyFehler) throw tappyFehler;

  const tappyKneipen = (tappy ?? []) as (Kneipe & { bewertungen: { rating: number }[] })[];
  // OSM-Kneipen, die schon bei Tappy eingetragen sind, nicht doppelt
  const osmKneipen = ohneVorhandeneKneipen((osm ?? []) as OsmKandidat[], tappyKneipen);

  return [
    ...tappyKneipen.map(
      (k): Kandidat => ({
        art: "tappy",
        kneipe: k,
        ratings: (k.bewertungen ?? []).map((b) => b.rating),
      })
    ),
    ...osmKneipen.map((o): Kandidat => ({ art: "osm", osm: o })),
  ];
}

export default function VorschlagFinder() {
  const { dict } = useTranslation();
  const t = dict.vorschlag;
  const supabase = useMemo(() => createClient(), []);

  const [phase, setPhase] = useState<"laden" | "fertig" | "fehler">("laden");
  const [standortFehlt, setStandortFehlt] = useState(false);
  const [standort, setStandort] = useState<Standort>(STANDARD_STANDORT);
  const [kandidaten, setKandidaten] = useState<Kandidat[]>([]);
  const [lernstand, setLernstand] = useState<Lernstand | null>(null);
  // In dieser Runde schon gezeigt (übersprungen oder bewertet)
  const [gezeigt, setGezeigt] = useState<Set<string>>(new Set());
  const [danke, setDanke] = useState(false);
  // Nur einmal beim Öffnen der Seite gelesen und dann fest - sonst würde
  // jedes erneute Laden die gerade gemerkten Vorschläge mitbestrafen und
  // am Ende wieder der Beste gewinnen. Was in dieser Runde gezeigt wird,
  // steuert "gezeigt".
  const [zuletztGezeigt] = useState<Map<string, number>>(() =>
    typeof window === "undefined" ? new Map() : zuletztGezeigtLaden()
  );
  const [jetzt] = useState(() => new Date());
  // "Heute mal anders": eigene Regler nur für diese Suche, ersetzen den
  // gespeicherten (und gelernten) Geschmack, solange gesetzt. Wird nicht
  // gespeichert. null = normaler Geschmack.
  const [abweichung, setAbweichung] = useState<Geschmack | null>(null);
  const [abweichungOffen, setAbweichungOffen] = useState(false);

  const laden = useCallback(async () => {
    setPhase("laden");
    try {
      const [ort, stand] = await Promise.all([standortHolen(), ladeLernstand(supabase)]);
      const basis = ort ?? STANDARD_STANDORT;
      setStandortFehlt(!ort);
      setStandort(basis);
      let liste = await ladeKandidaten(supabase, basis, 1);
      if (liste.length === 0) liste = await ladeKandidaten(supabase, basis, ERWEITERUNG);
      setLernstand(stand);
      setKandidaten(liste);
      setGezeigt(new Set());
      setPhase("fertig");
    } catch {
      setPhase("fehler");
    }
  }, [supabase]);

  useEffect(() => {
    laden();
  }, [laden]);

  const aktuell: Vorschlag | null = useMemo(() => {
    if (!lernstand) return null;
    const raus = new Set([...lernstand.ausgeschlossen, ...gezeigt]);
    const liste = sortiereVorschlaege(
      kandidaten,
      {
        geschmack: abweichung ?? lernstand.geschmack,
        standort,
        jetzt,
        bekannt: lernstand.bekannt,
        zuletztGezeigt,
      },
      raus
    );
    // Unter den besten Treffern losen statt immer Platz 1
    return waehleVorschlag(liste);
  }, [kandidaten, lernstand, abweichung, gezeigt, standort, jetzt, zuletztGezeigt]);

  // Für den nächsten Besuch merken, dass dieser Vorschlag schon kam
  const aktuellSchluessel = aktuell?.schluessel;
  useEffect(() => {
    if (!aktuellSchluessel || !aktuell) return;
    alsGezeigtMerken(aktuellSchluessel);
    // Messung: welche Vorschläge wurden gezeigt (nur angemeldet). Daraus
    // lassen sich Trefferquote und "danach wirklich hingegangen" (Check-in)
    // berechnen, siehe supabase/auswertung_vorschlaege.sql.
    if (lernstand?.userId) {
      supabase
        .from("vorschlag_anzeigen")
        .insert({
          user_id: lernstand.userId,
          kneipe_id: aktuell.kandidat.art === "tappy" ? aktuell.kandidat.kneipe.id : null,
          osm_id: aktuell.kandidat.art === "osm" ? aktuell.kandidat.osm.osm_id : null,
          punkte: Math.round(aktuell.punkte * 1000) / 1000,
          version: VORSCHLAG_VERSION,
        })
        .then(() => {
          // Fehler (z. B. Tabelle fehlt) still ignorieren - Messung ist Beiwerk
        });
    }
    // nur bei einem neuen Vorschlag, nicht bei jedem Neuzeichnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aktuellSchluessel]);

  function weiter(v: Vorschlag) {
    setGezeigt((g) => new Set([...g, v.schluessel]));
  }

  async function rueckmeldung(v: Vorschlag, gefallen: boolean, gruende: AblehnGrund[] = []) {
    // Sofort lokal lernen, damit schon der nächste Vorschlag besser passt -
    // nach denselben Regeln wie beim nächsten Laden
    const signal = signalAusRueckmeldung(
      { gefallen, achsen: v.achsen, gruende, created_at: new Date().toISOString() },
      new Date()
    );
    if (signal && !abweichung) {
      setLernstand((stand) => {
        if (!stand) return stand;
        const signale: LernSignal[] = [...stand.signale, signal];
        return { ...stand, signale, geschmack: berechneGeschmack(stand.basis, signale) };
      });
    }
    weiter(v);
    setDanke(true);
    setTimeout(() => setDanke(false), 2500);

    // Bei "heute mal anders" nicht speichern - sonst verschiebt ein
    // Ausreißer-Abend dauerhaft den normalen Geschmack
    if (lernstand?.userId && !abweichung) {
      await supabase.from("vorschlag_feedback").insert({
        user_id: lernstand.userId,
        kneipe_id: v.kandidat.art === "tappy" ? v.kandidat.kneipe.id : null,
        osm_id: v.kandidat.art === "osm" ? v.kandidat.osm.osm_id : null,
        gefallen,
        achsen: v.achsen,
        // Nur mitschicken, wenn vorhanden - so klappt das Speichern auch,
        // solange migration_vorschlag_gruende.sql noch fehlt
        ...(gruende.length > 0 ? { gruende } : {}),
      });
    }
  }

  if (phase === "laden") {
    return (
      <div className="flex items-center gap-3 opacity-90">
        <TappyLadeSymbol size={22} />
        <span>{t.laden}</span>
      </div>
    );
  }

  if (phase === "fehler") {
    return (
      <div>
        <p className="mb-3 opacity-90">{t.fehler}</p>
        <button type="button" onClick={laden} className="text-brass-500 underline">
          {t.erneutVersuchen}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {standortFehlt && <p className="text-xs opacity-70">{t.standortFehlt}</p>}

      {lernstand && !lernstand.userId && (
        <p className="text-xs opacity-80">
          {t.anmeldenHinweis}{" "}
          <Link href="/login" className="text-brass-500 underline">
            {t.anmelden}
          </Link>
        </p>
      )}
      {lernstand?.userId && !lernstand.eingerichtet && (
        <p className="text-xs opacity-80">
          {t.geschmackFehlt}{" "}
          <Link href="/geschmack" className="text-brass-500 underline">
            {t.geschmackEinrichten}
          </Link>
        </p>
      )}

      <HeuteMalAnders
        abweichung={abweichung}
        offen={abweichungOffen}
        onOeffnen={() => {
          // Start: die eigenen Regler (oder die Mitte, falls nie eingestellt)
          if (!abweichung) setAbweichung(lernstand?.basis ?? geschmackAusProfil(null));
          setAbweichungOffen(true);
        }}
        onChange={setAbweichung}
        onFertig={() => setAbweichungOffen(false)}
        onZuruecksetzen={() => {
          setAbweichung(null);
          setAbweichungOffen(false);
        }}
      />

      {danke && <p className="text-sm text-felt">{t.danke}</p>}

      {aktuell ? (
        <VorschlagKarte
          key={aktuell.schluessel}
          vorschlag={aktuell}
          onGefaellt={() => rueckmeldung(aktuell, true)}
          onGefaelltNicht={(gruende) => rueckmeldung(aktuell, false, gruende)}
          onAnderer={() => weiter(aktuell)}
        />
      ) : (
        <div>
          <p className="mb-3 opacity-90">{t.keineMehr}</p>
          <button
            type="button"
            onClick={() => setGezeigt(new Set())}
            className="text-brass-500 underline"
          >
            {t.nochmal}
          </button>
        </div>
      )}
    </div>
  );
}

// Aufklappbarer Bereich "Heute mal anders?": zunächst nur ein kleiner
// Knopf, erst beim Antippen erscheinen Regler und Muss-Kriterien.
function HeuteMalAnders({
  abweichung,
  offen,
  onOeffnen,
  onChange,
  onFertig,
  onZuruecksetzen,
}: {
  abweichung: Geschmack | null;
  offen: boolean;
  onOeffnen: () => void;
  onChange: (g: Geschmack) => void;
  onFertig: () => void;
  onZuruecksetzen: () => void;
}) {
  const { dict } = useTranslation();
  const t = dict.vorschlag;

  if (offen && abweichung) {
    return (
      <div className="rounded-2xl border border-brass-500/60 bg-bar-900 p-4">
        <div className="font-display text-lg font-semibold text-brass-500">
          {t.anders.titel}
        </div>
        <p className="text-xs opacity-70 mt-1 mb-4">{t.anders.hinweis}</p>
        <GeschmackEditor wert={abweichung} onChange={onChange} />
        <div className="flex flex-col gap-2 mt-5">
          <button
            type="button"
            onClick={onFertig}
            className="w-full rounded-full bg-brass-500 text-bar-950 font-semibold py-2.5"
          >
            {t.anders.fertig}
          </button>
          <button
            type="button"
            onClick={onZuruecksetzen}
            className="w-full rounded-full border border-bar-700 py-2.5 text-sm"
          >
            {t.anders.zuruecksetzen}
          </button>
        </div>
      </div>
    );
  }

  if (abweichung) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={onOeffnen}
          className="rounded-full bg-brass-500 text-bar-950 font-semibold px-3 py-1.5"
        >
          🎛️ {t.anders.aktiv}
        </button>
        <button type="button" onClick={onZuruecksetzen} className="text-brass-500 underline text-xs">
          {t.anders.zuruecksetzen}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onOeffnen}
      className="self-start rounded-full border border-bar-700 px-3 py-1.5 text-sm text-cream/80 hover:border-brass-500"
    >
      🎛️ {t.anders.oeffnen}
    </button>
  );
}

function VorschlagKarte({
  vorschlag,
  onGefaellt,
  onGefaelltNicht,
  onAnderer,
}: {
  vorschlag: Vorschlag;
  onGefaellt: () => void;
  onGefaelltNicht: (gruende: AblehnGrund[]) => void;
  onAnderer: () => void;
}) {
  const { dict } = useTranslation();
  const t = dict.vorschlag;
  // Nach "Eher nicht": kurz fragen, was nicht gepasst hat
  const [frageGrund, setFrageGrund] = useState(false);
  const [gruende, setGruende] = useState<AblehnGrund[]>([]);
  const { kandidat } = vorschlag;
  const ort = kandidat.art === "tappy" ? kandidat.kneipe : kandidat.osm;
  const typ = kandidatFuerKlassifizierung(kandidat).kneipentyp;

  const anlegenHref =
    kandidat.art === "osm"
      ? `/kneipen/neu?${new URLSearchParams({
          osmId: kandidat.osm.osm_id,
          osmName: kandidat.osm.name,
          osmAdresse: kandidat.osm.adresse ?? "",
          osmLat: String(kandidat.osm.lat),
          osmLng: String(kandidat.osm.lng),
          osmTyp: kandidat.osm.kneipentyp,
        }).toString()}`
      : null;

  return (
    <div className="bg-bar-800 border border-bar-700 rounded-2xl p-5">
      <div className="text-xs uppercase tracking-wide text-brass-400 mb-2">
        {t.unserVorschlag}
      </div>
      <h2 className="font-display font-bold text-2xl text-cream mb-1">{ort.name}</h2>
      {ort.adresse && <p className="text-sm opacity-70">{ort.adresse}</p>}
      <p className="text-sm opacity-80 mt-1">
        {formatiereEntfernung(vorschlag.entfernungMeter)} {t.entfernt} ·{" "}
        {dict.optionen.kneipentyp[typ]}
      </p>

      <p className="text-sm mt-3 flex items-center gap-1.5">
        {kandidat.art === "osm" ? (
          <span className="opacity-80">{t.nochNichtBeiTappy}</span>
        ) : vorschlag.durchschnitt != null ? (
          <span className="flex items-center gap-1.5 text-brass-400 font-semibold">
            <BeerMugIcon gefuellt size={16} />
            {vorschlag.durchschnitt.toFixed(1)} ({kandidat.ratings.length})
          </span>
        ) : (
          <span className="opacity-70">{t.keineBewertungen}</span>
        )}
      </p>

      {(vorschlag.passendeAchsen.length > 0 ||
        vorschlag.etiketten.length > 0 ||
        vorschlag.topInGegend ||
        vorschlag.jetztOffen) && (
        <div className="flex flex-wrap items-center gap-1.5 mt-3">
          {vorschlag.passendeAchsen.length > 0 && (
            <span className="text-xs opacity-70">{t.passtZuDir}</span>
          )}
          {vorschlag.passendeAchsen.map(({ regler, seite }) => (
            <span
              key={regler}
              className="text-xs bg-brass-500 text-bar-950 font-semibold rounded-full px-2.5 py-0.5"
            >
              {dict.geschmack.regler[regler][seite]}
            </span>
          ))}
          {vorschlag.topInGegend && (
            <span className="text-xs bg-cream text-bar-950 font-semibold rounded-full px-2.5 py-0.5">
              ★ {t.topInGegend}
            </span>
          )}
          {vorschlag.jetztOffen && (
            <span className="text-xs bg-felt text-cream rounded-full px-2.5 py-0.5">
              {t.jetztOffen}
            </span>
          )}
          {vorschlag.etiketten.slice(0, 3).map((e) => (
            <span
              key={e}
              className="text-xs border border-brass-600 text-brass-400 rounded-full px-2.5 py-0.5"
            >
              {dict.etiketten[e]}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mt-5">
        {kandidat.art === "tappy" ? (
          <Link href={`/kneipen/${kandidat.kneipe.id}`} className="text-brass-500 underline text-sm">
            {t.details}
          </Link>
        ) : (
          anlegenHref && (
            <Link href={anlegenHref} className="text-brass-500 underline text-sm">
              {t.anlegen}
            </Link>
          )
        )}
        <RouteButton lat={ort.lat} lng={ort.lng} />
      </div>

      {frageGrund ? (
        <div className="mt-5">
          <div className="text-sm font-semibold mb-1">{t.warumNicht}</div>
          <div className="text-xs opacity-70 mb-2">{t.warumNichtHinweis}</div>
          <div className="flex flex-wrap gap-2">
            {ABLEHN_GRUENDE.map((g) => {
              const aktiv = gruende.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={aktiv}
                  onClick={() =>
                    setGruende((alt) =>
                      aktiv ? alt.filter((x) => x !== g) : [...alt, g]
                    )
                  }
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                    aktiv
                      ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                      : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
                  }`}
                >
                  {t.gruende[g]}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <button
              type="button"
              onClick={() => onGefaelltNicht(gruende)}
              className="bg-brass-500 text-bar-950 font-semibold rounded-full px-5 py-2 hover:bg-brass-400 transition-colors"
            >
              {t.grundWeiter}
            </button>
            <button
              type="button"
              onClick={() => onGefaelltNicht([])}
              className="text-sm text-cream/70 underline"
            >
              {t.grundUeberspringen}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 mt-5">
            <button
              type="button"
              onClick={onGefaellt}
              className="bg-brass-500 text-bar-950 font-semibold rounded-full py-2 hover:bg-brass-400 transition-colors"
            >
              👍 {t.gefaellt}
            </button>
            <button
              type="button"
              onClick={() => setFrageGrund(true)}
              className="border border-bar-700 text-cream rounded-full py-2 hover:border-brass-500 transition-colors"
            >
              👎 {t.gefaelltNicht}
            </button>
          </div>
          <button
            type="button"
            onClick={onAnderer}
            className="block mx-auto mt-3 text-sm text-cream/70 underline"
          >
            {t.anderer}
          </button>
        </>
      )}
    </div>
  );
}
