"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { reverseGeocode } from "@/lib/geocoding";
import { PUSH_SCHLUESSEL_OEFFENTLICH, pushMoeglich } from "@/lib/push";
import type { BenachrichtigungEinstellungen, BenachrichtigungThema } from "@/lib/types";

// Bereich "Benachrichtigungen" im Profil (Schritt 1): Hauptschalter, ein
// Schalter je Thema, Gegend für "Neue Kneipen", Probe-Benachrichtigung.
// Einstellungen gelten fürs Konto (Tabelle benachrichtigung_einstellungen),
// die Erlaubnis gilt je Gerät (Tabelle push_abos).

const STANDARD: BenachrichtigungEinstellungen = {
  hauptschalter: false,
  nach_besuch: true,
  neue_kneipen: false,
  neue_kneipen_ebene: "stadt",
  gebiet_stadt: null,
  gebiet_bundesland: null,
  gebiet_land: null,
  eigene_eintraege: true,
  feierabend: false,
  neues_bei_tappy: false,
};

const THEMEN: BenachrichtigungThema[] = [
  "nach_besuch",
  "neue_kneipen",
  "eigene_eintraege",
  "feierabend",
  "neues_bei_tappy",
];

export default function BenachrichtigungenEinstellungen({
  userId,
  stammkneipe,
}: {
  userId: string;
  // Vorschlag für die Gegend bei "Neue Kneipen"
  stammkneipe: { name: string; lat: number; lng: number } | null;
}) {
  const supabase = createClient();
  const { dict } = useTranslation();
  const t = dict.benachrichtigungen;

  const [e, setE] = useState<BenachrichtigungEinstellungen>(STANDARD);
  const [geladen, setGeladen] = useState(false);
  const [moeglich, setMoeglich] = useState(true);
  // Ist DIESES Gerät angemeldet? (Hauptschalter gilt fürs Konto)
  const [diesesGeraet, setDiesesGeraet] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [beschaeftigt, setBeschaeftigt] = useState(false);

  useEffect(() => {
    setMoeglich(pushMoeglich());
    supabase
      .from("benachrichtigung_einstellungen")
      .select("*")
      .maybeSingle()
      .then(({ data }) => {
        if (data) setE({ ...STANDARD, ...data });
        setGeladen(true);
      });
    if (pushMoeglich()) {
      navigator.serviceWorker.getRegistration().then(async (reg) => {
        setDiesesGeraet(!!(await reg?.pushManager.getSubscription()));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function speichern(neu: BenachrichtigungEinstellungen) {
    setE(neu);
    await supabase
      .from("benachrichtigung_einstellungen")
      .upsert({ user_id: userId, ...neu, geaendert_am: new Date().toISOString() });
  }

  // Erlaubnis holen und dieses Gerät anmelden
  async function geraetAnmelden(): Promise<boolean> {
    const erlaubnis = await Notification.requestPermission();
    if (erlaubnis !== "granted") {
      setMeldung(t.erlaubnisAbgelehnt);
      return false;
    }
    const reg = await navigator.serviceWorker.ready;
    const abo =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: PUSH_SCHLUESSEL_OEFFENTLICH,
      }));
    const json = abo.toJSON();
    const { error } = await supabase.from("push_abos").upsert(
      {
        user_id: userId,
        endpoint: abo.endpoint,
        p256dh: json.keys?.p256dh ?? "",
        auth: json.keys?.auth ?? "",
        geraet: navigator.userAgent.slice(0, 200),
      },
      { onConflict: "endpoint" }
    );
    if (error) {
      setMeldung(t.fehler);
      return false;
    }
    setDiesesGeraet(true);
    return true;
  }

  async function geraetAbmelden() {
    const reg = await navigator.serviceWorker.getRegistration();
    const abo = await reg?.pushManager.getSubscription();
    if (abo) {
      await supabase.from("push_abos").delete().eq("endpoint", abo.endpoint);
      await abo.unsubscribe();
    }
    setDiesesGeraet(false);
  }

  async function hauptschalterUmlegen() {
    setMeldung(null);
    setBeschaeftigt(true);
    if (!e.hauptschalter) {
      if (await geraetAnmelden()) await speichern({ ...e, hauptschalter: true });
    } else {
      await geraetAbmelden();
      await speichern({ ...e, hauptschalter: false });
    }
    setBeschaeftigt(false);
  }

  // Stadt, Bundesland und Land zu einem Punkt ermitteln und speichern
  async function gegendAus(lat: number, lng: number, basis: BenachrichtigungEinstellungen) {
    const g = await reverseGeocode(lat, lng);
    await speichern({
      ...basis,
      gebiet_stadt: g.stadt,
      gebiet_bundesland: g.bundesland,
      gebiet_land: g.land,
    });
  }

  // Gegend aus dem aktuellen Standort übernehmen (nur auf Knopfdruck)
  function gegendUebernehmen() {
    setMeldung(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => gegendAus(pos.coords.latitude, pos.coords.longitude, e),
      () => setMeldung(t.standortFehlt)
    );
  }

  // "Neue Kneipen" einschalten: ohne gewählte Gegend die der Stammkneipe
  // als Vorschlag übernehmen (lässt sich danach ändern)
  async function themaUmlegen(thema: BenachrichtigungThema) {
    const neu = { ...e, [thema]: !e[thema] };
    const ohneGegend = !e.gebiet_stadt && !e.gebiet_bundesland && !e.gebiet_land;
    if (thema === "neue_kneipen" && neu.neue_kneipen && ohneGegend && stammkneipe) {
      setE(neu);
      await gegendAus(stammkneipe.lat, stammkneipe.lng, neu);
    } else {
      await speichern(neu);
    }
  }

  async function probeSchicken() {
    setMeldung(null);
    setBeschaeftigt(true);
    const res = await fetch("/api/push/test", { method: "POST" });
    setBeschaeftigt(false);
    setMeldung(res.ok ? t.probeUnterwegs : t.fehler);
  }

  if (!geladen) return null;

  const gegend =
    e.neue_kneipen_ebene === "stadt"
      ? e.gebiet_stadt
      : e.neue_kneipen_ebene === "bundesland"
        ? e.gebiet_bundesland
        : e.gebiet_land;

  return (
    <section>
      <h2 className="font-display font-bold text-xl mb-1">{t.titel}</h2>
      <p className="text-sm opacity-70 mb-4">{t.einleitung}</p>

      {!moeglich ? (
        <p className="text-sm rounded-lg border border-bar-700 bg-bar-800 px-4 py-3">
          {t.nichtMoeglich}
        </p>
      ) : (
        <>
          <Schalter
            label={t.hauptschalter}
            an={e.hauptschalter}
            onClick={hauptschalterUmlegen}
            deaktiviert={beschaeftigt}
            fett
          />

          {e.hauptschalter && !diesesGeraet && (
            <button
              type="button"
              onClick={() => geraetAnmelden()}
              className="text-sm text-brass-500 underline mt-2"
            >
              {t.diesesGeraetAnmelden}
            </button>
          )}

          {e.hauptschalter && (
            <div className="mt-4 flex flex-col gap-3 border-l-2 border-bar-700 pl-4">
              {THEMEN.map((thema) => (
                <div key={thema}>
                  <Schalter
                    label={t.themen[thema].titel}
                    hinweis={t.themen[thema].text}
                    an={e[thema]}
                    onClick={() => themaUmlegen(thema)}
                  />
                  {thema === "neue_kneipen" && e.neue_kneipen && (
                    <div className="mt-2 ml-1 flex flex-col gap-2 text-sm">
                      <div className="flex flex-wrap gap-2">
                        {(["stadt", "bundesland", "land"] as const).map((ebene) => (
                          <button
                            key={ebene}
                            type="button"
                            onClick={() => speichern({ ...e, neue_kneipen_ebene: ebene })}
                            className={`px-3 py-1 rounded-full border text-xs ${
                              e.neue_kneipen_ebene === ebene
                                ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
                                : "border-bar-700"
                            }`}
                          >
                            {t.ebenen[ebene]}
                          </button>
                        ))}
                      </div>
                      <p className="text-xs opacity-80">
                        {gegend ? `${t.deineGegend} ${gegend}` : t.keineGegend}{" "}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        {stammkneipe && (
                          <button
                            type="button"
                            onClick={() => gegendAus(stammkneipe.lat, stammkneipe.lng, e)}
                            className="text-brass-500 underline"
                          >
                            {t.wieStammkneipe} {stammkneipe.name}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={gegendUebernehmen}
                          className="text-brass-500 underline"
                        >
                          {t.gegendUebernehmen}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              <p className="text-xs opacity-60">{t.regeln}</p>

              {diesesGeraet && (
                <button
                  type="button"
                  onClick={probeSchicken}
                  disabled={beschaeftigt}
                  className="self-start text-sm rounded-full border border-bar-700 px-3 py-1.5 hover:border-brass-500"
                >
                  {t.probe}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {meldung && <p className="text-sm mt-3 opacity-90">{meldung}</p>}
    </section>
  );
}

function Schalter({
  label,
  hinweis,
  an,
  onClick,
  deaktiviert,
  fett,
}: {
  label: string;
  hinweis?: string;
  an: boolean;
  onClick: () => void;
  deaktiviert?: boolean;
  fett?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={an}
      onClick={onClick}
      disabled={deaktiviert}
      className="w-full flex items-start justify-between gap-4 text-left"
    >
      <span>
        <span className={`block text-sm ${fett ? "font-semibold" : ""}`}>{label}</span>
        {hinweis && <span className="block text-xs opacity-60 mt-0.5">{hinweis}</span>}
      </span>
      <span
        className={`shrink-0 mt-0.5 w-10 h-6 rounded-full relative transition-colors ${
          an ? "bg-brass-500" : "bg-bar-700"
        }`}
      >
        <span
          className={`absolute top-0.5 w-5 h-5 rounded-full bg-cream transition-all ${
            an ? "left-[18px]" : "left-0.5"
          }`}
        />
      </span>
    </button>
  );
}
