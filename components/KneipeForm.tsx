"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { reverseGeocode } from "@/lib/geocoding";
import LocationPickerLoader from "@/components/LocationPickerLoader";
import OeffnungszeitenEditor from "@/components/OeffnungszeitenEditor";
import { bereinigeOeffnungszeiten } from "@/lib/oeffnungszeiten";
import AspektEingabe from "@/components/AspektEingabe";
import BeerMugIcon from "@/components/BeerMugIcon";
import type {
  Kneipe,
  Preisklasse,
  Waehrung,
  Kneipentyp,
  Rauchpolitik,
  Getraenkeart,
  Zahlungsoption,
  Annehmlichkeit,
  EntertainmentOption,
  Snackart,
  Oeffnungszeiten,
} from "@/lib/types";
import { alleKneipentypen } from "@/lib/kneipentypen";
import {
  ENTWURF_WEITER,
  entwurfLoeschen,
  entwurfSpeichern,
  type KneipeEntwurf,
} from "@/lib/kneipeEntwurf";

const PREISKLASSEN: Preisklasse[] = ["$", "$$", "$$$"];
const WAEHRUNGEN: Waehrung[] = ["EUR", "USD", "GBP", "CHF"];
const RAUCHPOLITIKEN: Rauchpolitik[] = [
  "unbekannt",
  "nicht_erlaubt",
  "nur_draussen",
  "raucherraum",
  "erlaubt",
];
const KNEIPENTYPEN: Kneipentyp[] = [
  "pub",
  "bar",
  "cocktailbar",
  "sportsbar",
  "biergarten",
  "club",
  "brauereigaststaette",
  "weinbar",
  "rooftop_bar",
  "shisha_lounge",
  "alkoholfreie_bar",
  "anderer_trinkspot",
];
const GETRAENKEARTEN: Getraenkeart[] = [
  "flaschenbier",
  "gezapftes_bier",
  "wein",
  "cocktails",
  "mocktails",
  "tagesangebote",
  "alkoholfrei",
];
const ZAHLUNGSOPTIONEN: Zahlungsoption[] = [
  "bargeld",
  "kreditkarte",
  "debitkarte",
  "mobile_payment",
];
const ANNEHMLICHKEITEN: Annehmlichkeit[] = [
  "sitzplaetze_draussen",
  "barrierearm",
  "wlan",
];
const ENTERTAINMENT_OPTIONEN: EntertainmentOption[] = [
  "live_musik",
  "kicker",
  "dart",
  "billard",
  "quiz_public_viewing",
];
const SNACKARTEN: Snackart[] = [
  "knabberkram",
  "fingerfood",
  "warme_kueche",
  "dessert",
  "specials",
];

function toggleInArray<T>(arr: T[], wert: T): T[] {
  return arr.includes(wert) ? arr.filter((w) => w !== wert) : [...arr, wert];
}

// Auf Modulebene statt in KneipeForm definiert: sonst bekommen sie bei
// jedem Tastendruck (z.B. im "Sonstiges"-Freitext) eine neue Funktions-
// identität, React hält sie für eine andere Komponente und montiert den
// ganzen Akkordeon-Block neu ab/an - das Eingabefeld verliert dabei den
// Fokus nach jedem Zeichen.
function CheckboxGruppe<T extends string>({
  optionen,
  ausgewaehlt,
  onToggle,
  labels,
}: {
  optionen: T[];
  ausgewaehlt: T[];
  onToggle: (wert: T) => void;
  labels: Record<string, string>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {optionen.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onToggle(opt)}
          className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
            ausgewaehlt.includes(opt)
              ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
              : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
          }`}
        >
          {labels[opt]}
        </button>
      ))}
    </div>
  );
}

function KategorieKarte({
  label,
  zusammenfassung,
  offen,
  onToggle,
  children,
}: {
  label: string;
  zusammenfassung: string;
  offen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-bar-700 rounded-lg overflow-hidden bg-bar-800/40">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span>
          <span className="block text-sm font-semibold">{label}</span>
          {!offen && zusammenfassung && (
            <span className="block text-sm text-brass-400 mt-0.5">
              {zusammenfassung}
            </span>
          )}
        </span>
        <span className="text-xl opacity-70 shrink-0 leading-none">
          {offen ? "×" : "+"}
        </span>
      </button>
      {offen && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

export default function KneipeForm({
  modus,
  kneipeId,
  initialData,
  initialBewertung,
}: {
  modus: "neu" | "bearbeiten";
  kneipeId?: string;
  initialData?: Partial<Kneipe>;
  // Aus einem Entwurf (siehe lib/kneipeEntwurf.ts)
  initialBewertung?: KneipeEntwurf["bewertung"];
}) {
  const router = useRouter();
  const supabase = createClient();
  const { dict } = useTranslation();

  const [name, setName] = useState(initialData?.name ?? "");
  const [adresse, setAdresse] = useState(initialData?.adresse ?? "");
  const [land, setLand] = useState<string | null>(initialData?.land ?? null);
  const [lat, setLat] = useState<number | null>(initialData?.lat ?? null);
  const [lng, setLng] = useState<number | null>(initialData?.lng ?? null);
  const [beschreibung, setBeschreibung] = useState(
    initialData?.beschreibung ?? ""
  );
  const [preisklasse, setPreisklasse] = useState<Preisklasse | "">(
    initialData?.preisklasse ?? ""
  );
  const [preisHalberLiterBetrag, setPreisHalberLiterBetrag] = useState(
    initialData?.preis_0_5l_gezapft_betrag != null
      ? String(initialData.preis_0_5l_gezapft_betrag)
      : ""
  );
  const [preisHalberLiterWaehrung, setPreisHalberLiterWaehrung] =
    useState<Waehrung>(initialData?.preis_0_5l_gezapft_waehrung ?? "EUR");
  // Mehrfachauswahl: der zuerst gewählte Typ ist der Haupttyp (Glas auf der
  // Karte), die übrigen landen in weitere_kneipentypen
  const [kneipentypen, setKneipentypen] = useState<Kneipentyp[]>(
    initialData?.kneipentyp
      ? alleKneipentypen({
          kneipentyp: initialData.kneipentyp,
          weitere_kneipentypen: initialData.weitere_kneipentypen,
        })
      : []
  );
  const [rauchpolitik, setRauchpolitik] = useState<Rauchpolitik>(
    initialData?.rauchpolitik ?? "unbekannt"
  );
  const [getraenkearten, setGetraenkearten] = useState<Getraenkeart[]>(
    initialData?.getraenkearten ?? []
  );
  const [zahlungsoptionen, setZahlungsoptionen] = useState<Zahlungsoption[]>(
    initialData?.zahlungsoptionen ?? []
  );
  const [annehmlichkeiten, setAnnehmlichkeiten] = useState<Annehmlichkeit[]>(
    initialData?.annehmlichkeiten ?? []
  );
  const [snacksVorhanden, setSnacksVorhanden] = useState(
    initialData?.snacks_vorhanden ?? false
  );
  const [snackOptionen, setSnackOptionen] = useState<Snackart[]>(
    initialData?.snack_optionen ?? []
  );
  const [entertainmentVorhanden, setEntertainmentVorhanden] = useState(
    initialData?.entertainment_vorhanden ?? false
  );
  const [entertainmentOptionen, setEntertainmentOptionen] = useState<
    EntertainmentOption[]
  >(initialData?.entertainment_optionen ?? []);
  const [entertainmentSonstiges, setEntertainmentSonstiges] = useState(
    initialData?.entertainment_sonstiges ?? ""
  );
  const [oeffnungszeiten, setOeffnungszeiten] = useState<Oeffnungszeiten>(
    initialData?.oeffnungszeiten ?? {}
  );
  // Beim Anlegen aus OpenStreetMap sind die Zeiten schon übernommen - dann
  // zugeklappt lassen und nur darauf hinweisen. Beim Bearbeiten aufklappen.
  const oeffnungszeitenAusOsm =
    modus === "neu" &&
    Object.keys(initialData?.oeffnungszeiten ?? {}).length > 0;
  const [oeffnungszeitenSichtbar, setOeffnungszeitenSichtbar] = useState(
    modus === "bearbeiten" &&
      Object.keys(initialData?.oeffnungszeiten ?? {}).length > 0
  );
  const hatOeffnungszeiten = Object.keys(oeffnungszeiten).length > 0;
  const [getraenkeOffen, setGetraenkeOffen] = useState(
    (initialData?.getraenkearten ?? []).length > 0
  );
  const [zahlungOffen, setZahlungOffen] = useState(
    (initialData?.zahlungsoptionen ?? []).length > 0
  );
  const [annehmlichkeitenOffen, setAnnehmlichkeitenOffen] = useState(
    (initialData?.annehmlichkeiten ?? []).length > 0 ||
      !!initialData?.snacks_vorhanden ||
      !!initialData?.entertainment_vorhanden
  );
  const [webseite, setWebseite] = useState(initialData?.webseite ?? "");
  const [instagram, setInstagram] = useState(initialData?.instagram ?? "");
  // Kommt lat/lng schon vorausgefüllt rein (z.B. aus der OSM-Übernahme oder
  // beim Bearbeiten), muss die Karte nicht sofort im Weg stehen - erst bei
  // Bedarf einblenden. Fehlt der Standort noch, gleich offen zeigen.
  const [standortOffen, setStandortOffen] = useState(
    initialData?.lat == null || initialData?.lng == null
  );

  // Nur beim Neuanlegen: direkt mitbewerten, ohne den Umweg über die
  // Detailseite. Komplett optional - 0 bedeutet "keine Bewertung abgegeben".
  const [bewertungRating, setBewertungRating] = useState(initialBewertung?.rating ?? 0);
  const [bewertungKommentar, setBewertungKommentar] = useState(
    initialBewertung?.kommentar ?? ""
  );
  const [bewertungPositiveAspekte, setBewertungPositiveAspekte] = useState<
    string[]
  >(initialBewertung?.positiv ?? []);
  const [bewertungNegativeAspekte, setBewertungNegativeAspekte] = useState<
    string[]
  >(initialBewertung?.negativ ?? []);
  // Ohne Anmeldung abgeschickt: Entwurf gemerkt, Anmelde-Knöpfe zeigen
  const [entwurfGemerkt, setEntwurfGemerkt] = useState(false);

  // Nur beim Neuanlegen: Fotos werden erst nach erfolgreichem Speichern der
  // Kneipe hochgeladen (Storage-Pfad + kneipen_fotos-Zeile brauchen die
  // echte kneipe_id, die es vor dem Insert noch nicht gibt).
  const [fotos, setFotos] = useState<File[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Kommt lat/lng schon vorausgefüllt rein (OSM-Übernahme) und der
  // Standort-Akkordeon bleibt eingeklappt, wird die Karte nie gemountet -
  // ohne diesen Effekt bliebe "land" dann leer. Läuft nur einmal beim
  // Mount, ein späterer manueller Standortwechsel aktualisiert es live
  // über LocationPicker.tsx.
  useEffect(() => {
    if (land || lat === null || lng === null) return;
    reverseGeocode(lat, lng).then(({ land: gefundenesLand }) => {
      if (gefundenesLand) setLand(gefundenesLand);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (lat === null || lng === null) {
      setError(dict.kneipeForm.fehlerStandort);
      return;
    }

    if (!preisklasse) {
      setError(dict.kneipeForm.fehlerPreisklasse);
      return;
    }

    if (kneipentypen.length === 0) {
      setError(dict.kneipeForm.fehlerKneipentyp);
      return;
    }

    setLoading(true);

    const payload = {
      name,
      adresse,
      land,
      lat,
      lng,
      beschreibung,
      preisklasse,
      preis_0_5l_gezapft_betrag: preisHalberLiterBetrag.trim()
        ? Number(preisHalberLiterBetrag)
        : null,
      preis_0_5l_gezapft_waehrung: preisHalberLiterWaehrung,
      kneipentyp: kneipentypen[0],
      weitere_kneipentypen: kneipentypen.slice(1),
      rauchpolitik,
      getraenkearten,
      zahlungsoptionen,
      annehmlichkeiten,
      snacks_vorhanden: snacksVorhanden,
      snack_optionen: snacksVorhanden ? snackOptionen : [],
      entertainment_vorhanden: entertainmentVorhanden,
      entertainment_optionen: entertainmentVorhanden ? entertainmentOptionen : [],
      entertainment_sonstiges: entertainmentVorhanden
        ? entertainmentSonstiges
        : null,
      oeffnungszeiten: bereinigeOeffnungszeiten(oeffnungszeiten),
      webseite,
      instagram,
    };

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      if (modus === "neu") {
        // Nicht verwerfen: merken und nach der Anmeldung zurückholen
        entwurfSpeichern({
          kneipe: { ...payload, osm_id: initialData?.osm_id ?? null },
          bewertung: {
            rating: bewertungRating,
            kommentar: bewertungKommentar,
            positiv: bewertungPositiveAspekte,
            negativ: bewertungNegativeAspekte,
          },
        });
        setEntwurfGemerkt(true);
      } else {
        setError(dict.ratingForm.fehlerNichtAngemeldet);
      }
      return;
    }

    const { data: gespeichert, error } =
      modus === "neu"
        ? await supabase
            .from("kneipen")
            .insert({
              ...payload,
              erstellt_von: user.id,
              // Verbindung zum leeren Glas (OpenStreetMap), falls von dort
              ...(initialData?.osm_id ? { osm_id: initialData.osm_id } : {}),
            })
            .select()
            .single()
        : await supabase
            .from("kneipen")
            .update(payload)
            .eq("id", kneipeId)
            .select()
            .single();

    if (error) {
      setLoading(false);
      setError(error.message);
      return;
    }

    // Direkt mitbewerten (nur beim Neuanlegen, komplett optional) - schlägt
    // das fehl, war die Kneipe trotzdem erfolgreich angelegt, also nicht
    // blockieren, sondern einfach normal weiterleiten.
    if (modus === "neu" && bewertungRating > 0) {
      await supabase.from("bewertungen").upsert(
        {
          kneipe_id: gespeichert.id,
          user_id: user.id,
          rating: bewertungRating,
          kommentar: bewertungKommentar,
          positive_aspekte: bewertungPositiveAspekte,
          negative_aspekte: bewertungNegativeAspekte,
        },
        { onConflict: "kneipe_id,user_id" }
      );
    }

    // Fotos direkt mit hochladen (nur beim Neuanlegen, komplett optional) -
    // dieselbe Logik wie KneipenFotos.tsx, nur mit der frisch erzeugten id.
    // Best effort: ein fehlgeschlagenes Foto blockiert das Anlegen nicht.
    if (modus === "neu" && fotos.length > 0) {
      for (const datei of fotos) {
        const endung = datei.name.split(".").pop();
        const pfad = `${gespeichert.id}/${user.id}/${crypto.randomUUID()}.${endung}`;
        const { error: uploadError } = await supabase.storage
          .from("kneipen-fotos")
          .upload(pfad, datei);
        if (!uploadError) {
          await supabase.from("kneipen_fotos").insert({
            kneipe_id: gespeichert.id,
            hochgeladen_von: user.id,
            storage_path: pfad,
          });
        }
      }
    }

    if (modus === "neu") entwurfLoeschen();
    setLoading(false);
    router.push(
      modus === "neu"
        ? `/kneipen/${gespeichert.id}?belohnung=eintragen`
        : `/kneipen/${gespeichert.id}`
    );
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Name */}
      <label className="flex flex-col gap-1 text-sm">
        {dict.kneipeNeu.name}
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
        />
      </label>

      {/* Standort - eingeklappt, wenn schon vorausgefüllt (OSM-Übernahme / Bearbeiten) */}
      <KategorieKarte
        label={dict.kneipeForm.standortLabel}
        zusammenfassung={adresse || dict.kneipeForm.standortFestgelegt}
        offen={standortOffen}
        onToggle={() => setStandortOffen(!standortOffen)}
      >
        <div className="flex flex-col gap-4">
          <LocationPickerLoader
            lat={lat}
            lng={lng}
            onChange={(neuLat, neuLng) => {
              setLat(neuLat);
              setLng(neuLng);
            }}
            onAdresseChange={setAdresse}
            onLandChange={setLand}
          />

          {/* Adresse (Freitext, optional zusätzlich zur Karte) */}
          <label className="flex flex-col gap-1 text-sm">
            {dict.kneipeNeu.adresse}
            <input
              value={adresse}
              onChange={(e) => setAdresse(e.target.value)}
              placeholder={dict.kneipeNeu.adressePlaceholder}
              className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
            />
          </label>
        </div>
      </KategorieKarte>

      {/* Preisklasse */}
      <div>
        <span className="block mb-2 text-sm font-semibold">
          {dict.kneipeForm.preisklasseLabel}
        </span>
        <div className="flex gap-2">
          {PREISKLASSEN.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPreisklasse(p)}
              className={`px-4 py-1.5 rounded-full text-sm border transition-colors ${
                preisklasse === p
                  ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                  : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
              }`}
            >
              {dict.optionen.preisklasse[p]}
            </button>
          ))}
        </div>

        {preisklasse && (
          <div className="flex flex-col gap-1 text-sm mt-3">
            <span>{dict.kneipeForm.preisHalberLiterLabel}</span>
            <div className="flex gap-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.10"
                min="0"
                value={preisHalberLiterBetrag}
                onChange={(e) => setPreisHalberLiterBetrag(e.target.value)}
                placeholder={dict.kneipeForm.preisHalberLiterPlaceholder}
                className="flex-1 bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
              />
              <select
                value={preisHalberLiterWaehrung}
                onChange={(e) =>
                  setPreisHalberLiterWaehrung(e.target.value as Waehrung)
                }
                className="w-24 bg-bar-800 border border-bar-700 rounded-lg px-2 py-2 focus-visible:border-brass-500"
              >
                {WAEHRUNGEN.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Kneipentyp */}
      <div>
        <span className="block text-sm font-semibold">
          {dict.kneipeForm.kneipentypLabel}
        </span>
        <span className="block mb-2 text-xs text-cream/60">
          {dict.kneipeForm.kneipentypHinweis}
        </span>
        <div className="flex flex-wrap gap-2">
          {KNEIPENTYPEN.map((t) => {
            const istHaupttyp = kneipentypen[0] === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={kneipentypen.includes(t)}
                onClick={() => setKneipentypen((vorher) => toggleInArray(vorher, t))}
                className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                  kneipentypen.includes(t)
                    ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                    : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
                }`}
              >
                {istHaupttyp && (
                  <span aria-label={dict.kneipeForm.haupttyp} title={dict.kneipeForm.haupttyp}>
                    ★{" "}
                  </span>
                )}
                {dict.optionen.kneipentyp[t]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rauchpolitik */}
      <div>
        <span className="block mb-2 text-sm font-semibold">
          {dict.kneipeForm.rauchpolitikLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {RAUCHPOLITIKEN.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRauchpolitik(r)}
              className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                rauchpolitik === r
                  ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                  : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
              }`}
            >
              {dict.optionen.rauchpolitik[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Beschreibung */}
      <label className="flex flex-col gap-1 text-sm">
        {dict.kneipeNeu.beschreibung}
        <textarea
          value={beschreibung}
          onChange={(e) => setBeschreibung(e.target.value)}
          placeholder={dict.kneipeNeu.beschreibungPlaceholder}
          rows={3}
          className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
        />
      </label>

      {/* Getränkearten */}
      <KategorieKarte
        label={dict.kneipeForm.getraenkeLabel}
        zusammenfassung={getraenkearten
          .map((w) => dict.optionen.getraenkearten[w])
          .join(" · ")}
        offen={getraenkeOffen}
        onToggle={() => setGetraenkeOffen(!getraenkeOffen)}
      >
        <CheckboxGruppe
          optionen={GETRAENKEARTEN}
          ausgewaehlt={getraenkearten}
          onToggle={(w) => setGetraenkearten(toggleInArray(getraenkearten, w))}
          labels={dict.optionen.getraenkearten}
        />
      </KategorieKarte>

      {/* Zahlungsoptionen */}
      <KategorieKarte
        label={dict.kneipeForm.zahlungLabel}
        zusammenfassung={zahlungsoptionen
          .map((w) => dict.optionen.zahlungsoptionen[w])
          .join(" · ")}
        offen={zahlungOffen}
        onToggle={() => setZahlungOffen(!zahlungOffen)}
      >
        <CheckboxGruppe
          optionen={ZAHLUNGSOPTIONEN}
          ausgewaehlt={zahlungsoptionen}
          onToggle={(w) =>
            setZahlungsoptionen(toggleInArray(zahlungsoptionen, w))
          }
          labels={dict.optionen.zahlungsoptionen}
        />
      </KategorieKarte>

      {/* Annehmlichkeiten (inkl. Snacks & Entertainment) */}
      <KategorieKarte
        label={dict.kneipeForm.annehmlichkeitenLabel}
        zusammenfassung={[
          ...annehmlichkeiten.map((w) => dict.optionen.annehmlichkeiten[w]),
          ...(snacksVorhanden ? [dict.kneipeForm.snacksLabel] : []),
          ...(entertainmentVorhanden ? [dict.kneipeForm.entertainmentLabel] : []),
        ].join(" · ")}
        offen={annehmlichkeitenOffen}
        onToggle={() => setAnnehmlichkeitenOffen(!annehmlichkeitenOffen)}
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {ANNEHMLICHKEITEN.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() =>
                  setAnnehmlichkeiten(toggleInArray(annehmlichkeiten, opt))
                }
                className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                  annehmlichkeiten.includes(opt)
                    ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                    : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
                }`}
              >
                {dict.optionen.annehmlichkeiten[opt]}
              </button>
            ))}

            {/* Snacks */}
            <button
              type="button"
              onClick={() => setSnacksVorhanden(!snacksVorhanden)}
              className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                snacksVorhanden
                  ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                  : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
              }`}
            >
              {dict.kneipeForm.snacksLabel}
            </button>

            {/* Entertainment */}
            <button
              type="button"
              onClick={() => setEntertainmentVorhanden(!entertainmentVorhanden)}
              className={`px-3 py-1.5 rounded-md text-sm border transition-colors ${
                entertainmentVorhanden
                  ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                  : "bg-transparent border-bar-700 text-cream/80 hover:border-brass-500"
              }`}
            >
              {dict.kneipeForm.entertainmentLabel}
            </button>
          </div>

          {snacksVorhanden && (
            <div className="pl-6">
              <CheckboxGruppe
                optionen={SNACKARTEN}
                ausgewaehlt={snackOptionen}
                onToggle={(w) => setSnackOptionen(toggleInArray(snackOptionen, w))}
                labels={dict.optionen.snackarten}
              />
            </div>
          )}

          {entertainmentVorhanden && (
            <div className="pl-6 flex flex-col gap-3">
              <CheckboxGruppe
                optionen={ENTERTAINMENT_OPTIONEN}
                ausgewaehlt={entertainmentOptionen}
                onToggle={(w) =>
                  setEntertainmentOptionen(
                    toggleInArray(entertainmentOptionen, w)
                  )
                }
                labels={dict.optionen.entertainmentOptionen}
              />
              <input
                value={entertainmentSonstiges}
                onChange={(e) => setEntertainmentSonstiges(e.target.value)}
                placeholder={dict.kneipeForm.entertainmentSonstigesPlaceholder}
                className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 text-sm focus-visible:border-brass-500"
              />
            </div>
          )}
        </div>
      </KategorieKarte>

      {/* Öffnungszeiten */}
      <div>
        <span className="block mb-2 text-sm font-semibold">
          {dict.kneipeForm.oeffnungszeitenLabel}
          {oeffnungszeitenAusOsm && hatOeffnungszeiten && (
            <span className="font-normal opacity-70">
              {" "}
              {dict.kneipeForm.oeffnungszeitenAusOsm}
            </span>
          )}
        </span>
        {oeffnungszeitenSichtbar ? (
          <div className="flex flex-col gap-2">
            <OeffnungszeitenEditor
              value={oeffnungszeiten}
              onChange={setOeffnungszeiten}
            />
            <button
              type="button"
              onClick={() => {
                // Wirklich verwerfen, nicht nur verstecken - sonst würde
                // Unsichtbares trotzdem gespeichert
                setOeffnungszeiten({});
                setOeffnungszeitenSichtbar(false);
              }}
              className="self-start text-xs text-brass-400 underline"
            >
              {dict.kneipeForm.oeffnungszeitenAusblenden}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOeffnungszeitenSichtbar(true)}
            className="px-3 py-1.5 rounded-md text-sm border border-bar-700 text-cream/80 hover:border-brass-500 transition-colors"
          >
            {hatOeffnungszeiten
              ? dict.kneipeForm.oeffnungszeitenBearbeiten
              : dict.kneipeForm.oeffnungszeitenEintragen}
          </button>
        )}
      </div>

      {/* Webseite / Instagram */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-sm">
          {dict.kneipeForm.webseiteLabel}
          <input
            type="url"
            value={webseite}
            onChange={(e) => setWebseite(e.target.value)}
            placeholder="https://…"
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {dict.kneipeForm.instagramLabel}
          <input
            type="url"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            placeholder="https://instagram.com/…"
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>
      </div>

      {/* Fotos - nur beim Neuanlegen, komplett optional */}
      {modus === "neu" && (
        <div>
          <span className="block mb-2 text-sm font-semibold">
            {dict.kneipeDetailExtra.fotosLabel}
          </span>

          {fotos.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {fotos.map((datei, i) => (
                <div
                  key={i}
                  className="relative w-16 h-16 rounded-lg overflow-hidden border border-bar-700"
                >
                  <img
                    src={URL.createObjectURL(datei)}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
                    aria-label={dict.kneipeDetailExtra.fotoEntfernen}
                    className="absolute top-0.5 right-0.5 w-5 h-5 flex items-center justify-center rounded-full bg-bar-950/80 text-cream text-xs"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs opacity-60 mb-2">{dict.kneipeDetailExtra.fotoHinweis}</p>
          <label className="inline-block text-xs">
            <span className="bg-bar-800 border border-bar-700 rounded-full px-3 py-1.5 cursor-pointer hover:border-brass-500 transition-colors inline-block">
              {dict.kneipeDetailExtra.fotosHinzufuegen}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const neu = Array.from(e.target.files ?? []);
                setFotos([...fotos, ...neu]);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
        </div>
      )}

      {/* Direkt mitbewerten - nur beim Neuanlegen, komplett optional */}
      {modus === "neu" && (
        <div className="border border-bar-700 rounded-lg p-4 flex flex-col gap-3">
          <div>
            <span className="block text-sm font-semibold">
              {dict.kneipeNeu.bewertungLabel}
            </span>
            <span className="block text-xs opacity-70 mt-0.5">
              {dict.kneipeNeu.bewertungHinweis}
            </span>
          </div>

          <div className="flex gap-1" role="radiogroup" aria-label="Bewertung">
            {[1, 2, 3, 4, 5].map((wert) => (
              <button
                key={wert}
                type="button"
                role="radio"
                aria-checked={bewertungRating === wert}
                onClick={() =>
                  setBewertungRating(bewertungRating === wert ? 0 : wert)
                }
                title={`${wert} / 5`}
                className={`transition-colors ${
                  wert <= bewertungRating
                    ? "text-brass-500"
                    : "text-cream/30 hover:text-brass-400"
                }`}
              >
                <BeerMugIcon gefuellt={wert <= bewertungRating} />
              </button>
            ))}
          </div>

          {bewertungRating > 0 && (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <AspektEingabe
                  werte={bewertungPositiveAspekte}
                  onChange={setBewertungPositiveAspekte}
                  label={dict.ratingForm.positiveAspekteLabel}
                  placeholder={dict.ratingForm.aspektPlaceholder}
                  entfernenLabel={dict.ratingForm.aspektEntfernen}
                />
                <AspektEingabe
                  werte={bewertungNegativeAspekte}
                  onChange={setBewertungNegativeAspekte}
                  label={dict.ratingForm.negativeAspekteLabel}
                  placeholder={dict.ratingForm.aspektPlaceholder}
                  entfernenLabel={dict.ratingForm.aspektEntfernen}
                />
              </div>

              <textarea
                value={bewertungKommentar}
                onChange={(e) => setBewertungKommentar(e.target.value)}
                rows={2}
                placeholder={dict.ratingForm.kommentarPlaceholder}
                className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 text-sm focus-visible:border-brass-500"
              />
            </>
          )}
        </div>
      )}

      {error && <p className="text-warn text-sm">{error}</p>}

      {entwurfGemerkt && (
        <div className="rounded-lg border border-brass-500 bg-bar-800 px-4 py-3 text-sm">
          <p className="font-semibold text-brass-400 mb-1">{dict.kneipeForm.entwurfTitel}</p>
          <p className="opacity-90 mb-3">
            {dict.kneipeForm.entwurfText}
            {fotos.length > 0 && ` ${dict.kneipeForm.entwurfFotos}`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/login?weiter=${encodeURIComponent(ENTWURF_WEITER)}`}
              className="rounded-full bg-brass-500 text-bar-950 font-semibold px-4 py-2"
            >
              {dict.kneipeForm.entwurfAnmelden}
            </Link>
            <Link
              href={`/register?weiter=${encodeURIComponent(ENTWURF_WEITER)}`}
              className="rounded-full border border-bar-700 px-4 py-2"
            >
              {dict.kneipeForm.entwurfRegistrieren}
            </Link>
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="bg-brass-500 text-bar-950 font-semibold rounded-full py-2 mt-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
      >
        {loading
          ? dict.kneipeNeu.buttonLoading
          : modus === "neu"
          ? dict.kneipeNeu.button
          : dict.kneipeForm.buttonAktualisieren}
      </button>
    </form>
  );
}
