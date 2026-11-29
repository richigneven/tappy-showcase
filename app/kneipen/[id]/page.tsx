import { createClient } from "@/lib/supabase/server";
import RatingForm from "@/components/RatingForm";
import RouteButton from "@/components/RouteButton";
import BeerMugIcon from "@/components/BeerMugIcon";
import KneipenFotos from "@/components/KneipenFotos";
import MeldenKnopf from "@/components/MeldenKnopf";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getServerDictionary, getServerLocale } from "@/lib/i18n/server";
import { ladeKneipeKurz } from "@/lib/kneipeKurz";
import { fuelle } from "@/lib/seo";
import { istTagBekannt } from "@/lib/oeffnungszeiten";
import UhrUnbekanntIcon from "@/components/UhrUnbekanntIcon";
import BelohnungNachEintragen from "@/components/BelohnungNachEintragen";
import { kneipenEtiketten } from "@/lib/klassifizierung";
import CheckinBereich from "@/components/CheckinBereich";
import type { Kneipe } from "@/lib/types";
import { alleKneipentypen } from "@/lib/kneipentypen";

const WOCHENTAGE = [
  "montag",
  "dienstag",
  "mittwoch",
  "donnerstag",
  "freitag",
  "samstag",
  "sonntag",
] as const;

// Titel für Google und Vorschau beim Teilen, z. B.
// "Zum Goldenen Hahn – Kneipe/Pub in Köln | Tappy"
export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const dict = getServerDictionary();
  const k = await ladeKneipeKurz(createClient(), params.id, getServerLocale());
  if (!k) return {};
  const titel = fuelle(k.ort ? dict.seo.kneipeTitel : dict.seo.kneipeTitelOhneOrt, {
    name: k.name,
    typ: k.typ,
    ort: k.ort ?? "",
  });
  let beschreibung = fuelle(dict.seo.kneipeBeschreibung, { name: k.name });
  if (k.schnitt) {
    beschreibung =
      fuelle(dict.seo.kneipeBewertet, { schnitt: k.schnitt, anzahl: k.bewertungenText }) +
      " " +
      beschreibung;
  }
  return { title: titel, description: beschreibung };
}

export default async function KneipeDetailPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { belohnung?: string };
}) {
  const supabase = createClient();
  const dict = getServerDictionary();

  const { data: kneipe } = await supabase
    .from("kneipen")
    // "!erstellt_von": Seit profiles.stammkneipe_id gibt es zwei Verbindungen
    // zwischen kneipen und profiles - ohne Angabe lehnt Supabase die Abfrage
    // als mehrdeutig ab (PGRST201) und die Seite zeigte 404.
    .select("*, profiles!erstellt_von(display_name, profil_oeffentlich)")
    .eq("id", params.id)
    .single();

  if (!kneipe) notFound();

  const { data: bewertungen } = await supabase
    .from("bewertungen")
    .select("*, profiles(display_name, avatar_url, profil_oeffentlich)")
    .eq("kneipe_id", params.id)
    .order("created_at", { ascending: false });

  const { data: fotoZeilen } = await supabase
    .from("kneipen_fotos")
    .select("id, storage_path, hochgeladen_von")
    .eq("kneipe_id", params.id)
    .order("created_at", { ascending: false });

  const fotos = (fotoZeilen ?? []).map((f) => ({
    id: f.id,
    hochgeladenVon: f.hochgeladen_von as string | null,
    url: supabase.storage.from("kneipen-fotos").getPublicUrl(f.storage_path)
      .data.publicUrl,
  }));

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const ratings = (bewertungen ?? []).map((b: any) => b.rating);
  const durchschnitt =
    ratings.length > 0
      ? (ratings.reduce((a: number, b: number) => a + b, 0) / ratings.length).toFixed(1)
      : null;

  const eigeneBewertung = (bewertungen ?? []).find(
    (b: any) => b.user_id === user?.id
  );

  // Bearbeiten dürfen der Eintragende und Admins (migration_admin_bearbeiten.sql)
  const istEigentuemer =
    !!user &&
    (user.id === kneipe.erstellt_von ||
      (await supabase.rpc("ist_admin")).data === true);
  const etiketten = kneipenEtiketten(kneipe as Kneipe);

  // Gesamtzahl der Check-ins (inkl. derer am früheren leeren Glas). Fehlt die
  // Funktion noch (Migration nicht eingespielt), bleibt die Zahl weg.
  const { data: checkinAnzahl } = await supabase.rpc("checkin_anzahl", {
    p_kneipe_id: kneipe.id,
    p_osm_id: kneipe.osm_id ?? null,
  });

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      {searchParams?.belohnung === "eintragen" && <BelohnungNachEintragen />}
      <div className="flex items-start justify-between gap-4 mb-1">
        <h1 className="font-display font-bold text-3xl text-brass-500">
          {kneipe.name}
        </h1>
        {istEigentuemer && (
          <Link
            href={`/kneipen/${kneipe.id}/bearbeiten`}
            className="text-xs text-brass-400 underline shrink-0 mt-2"
          >
            {dict.kneipeDetailExtra.bearbeiten}
          </Link>
        )}
      </div>
      {kneipe.adresse && (
        <p className="text-sm opacity-70 mb-1">{kneipe.adresse}</p>
      )}

      {kneipe.erstellt_von && (
        <p className="text-xs opacity-60 mb-3">
          {dict.kneipeDetailExtra.eingetragenVon}:{" "}
          {kneipe.profiles?.profil_oeffentlich ? (
            <Link
              href={`/nutzer/${kneipe.erstellt_von}`}
              className="text-brass-400 underline"
            >
              {kneipe.profiles?.display_name ?? dict.kneipeDetail.anonym}
            </Link>
          ) : (
            dict.kneipeDetail.anonym
          )}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-sm bg-bar-800 border border-bar-700 rounded-full px-3 py-1">
          {dict.optionen.preisklasse[kneipe.preisklasse as "$" | "$$" | "$$$"]}
          {kneipe.preis_0_5l_gezapft_betrag != null &&
            ` · ${kneipe.preis_0_5l_gezapft_betrag.toFixed(2)} ${kneipe.preis_0_5l_gezapft_waehrung}`}
        </span>
        {kneipe.kneipentyp &&
          alleKneipentypen(kneipe).map((t) => (
            <span
              key={t}
              className="text-sm bg-bar-800 border border-bar-700 rounded-full px-3 py-1"
            >
              {dict.optionen.kneipentyp[t as keyof typeof dict.optionen.kneipentyp]}
            </span>
          ))}
        {kneipe.rauchpolitik && kneipe.rauchpolitik !== "unbekannt" && (
          <span className="text-sm bg-bar-800 border border-bar-700 rounded-full px-3 py-1">
            🚬{" "}
            {dict.optionen.rauchpolitik[kneipe.rauchpolitik as keyof typeof dict.optionen.rauchpolitik]}
          </span>
        )}
        <RouteButton lat={kneipe.lat} lng={kneipe.lng} />
      </div>

      <CheckinBereich
        kneipeId={kneipe.id}
        osmId={kneipe.osm_id ?? null}
        lat={kneipe.lat}
        lng={kneipe.lng}
        anzahl={typeof checkinAnzahl === "number" ? checkinAnzahl : null}
      />

      {etiketten.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs opacity-60 uppercase tracking-wide">
            {dict.etiketten.titel}
          </span>
          {etiketten.map((e) => (
            <span
              key={e}
              className="text-xs border border-brass-600 text-brass-400 rounded-full px-2.5 py-0.5"
            >
              {dict.etiketten[e]}
            </span>
          ))}
        </div>
      )}

      <p className="mb-6 flex items-center gap-2">
        {durchschnitt ? (
          <span className="flex items-center gap-1.5 text-brass-400 font-semibold">
            <BeerMugIcon gefuellt size={18} />
            {durchschnitt}
          </span>
        ) : (
          <span className="opacity-70">{dict.kneipeDetail.keineBewertungen}</span>
        )}
        <span className="opacity-70">
          ({ratings.length}{" "}
          {ratings.length === 1
            ? dict.kneipeDetail.bewertungEinzahl
            : dict.kneipeDetail.bewertungMehrzahl}
          )
        </span>
      </p>

      {kneipe.beschreibung && (
        <p className="mb-8 opacity-90">{kneipe.beschreibung}</p>
      )}

      <div className="mb-8">
        <h2 className="font-display font-bold text-xl mb-4">
          {dict.kneipeDetailExtra.fotosLabel}
        </h2>
        <KneipenFotos
          kneipeId={kneipe.id}
          fotos={fotos.map((f) => ({
            ...f,
            eigenes: !!user && f.hochgeladenVon === user.id,
          }))}
          eingeloggt={!!user}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-6 mb-8 text-sm">
        {kneipe.getraenkearten?.length > 0 && (
          <div>
            <h3 className="opacity-60 text-xs uppercase tracking-wide mb-1">
              {dict.kneipeForm.getraenkeLabel}
            </h3>
            <p>
              {kneipe.getraenkearten
                .map((g: string) => dict.optionen.getraenkearten[g as keyof typeof dict.optionen.getraenkearten])
                .join(", ")}
            </p>
          </div>
        )}

        {kneipe.zahlungsoptionen?.length > 0 && (
          <div>
            <h3 className="opacity-60 text-xs uppercase tracking-wide mb-1">
              {dict.kneipeForm.zahlungLabel}
            </h3>
            <p>
              {kneipe.zahlungsoptionen
                .map((z: string) => dict.optionen.zahlungsoptionen[z as keyof typeof dict.optionen.zahlungsoptionen])
                .join(", ")}
            </p>
          </div>
        )}

        {kneipe.annehmlichkeiten?.length > 0 && (
          <div>
            <h3 className="opacity-60 text-xs uppercase tracking-wide mb-1">
              {dict.kneipeForm.annehmlichkeitenLabel}
            </h3>
            <p>
              {kneipe.annehmlichkeiten
                .map((a: string) => dict.optionen.annehmlichkeiten[a as keyof typeof dict.optionen.annehmlichkeiten])
                .join(", ")}
            </p>
          </div>
        )}

        {(kneipe.snacks_vorhanden || kneipe.entertainment_vorhanden) && (
          <div>
            <h3 className="opacity-60 text-xs uppercase tracking-wide mb-1">
              {dict.kneipeDetailExtra.entertainment}
            </h3>
            <p>
              {kneipe.snacks_vorhanden && (
                <>
                  🍿{" "}
                  {[
                    dict.kneipeDetailExtra.snacksVorhanden,
                    ...(kneipe.snack_optionen ?? []).map(
                      (o: string) => dict.optionen.snackarten[o as keyof typeof dict.optionen.snackarten]
                    ),
                  ]
                    .filter(Boolean)
                    .join(", ")}
                  <br />
                </>
              )}
              {kneipe.entertainment_vorhanden && (
                <>
                  🎮{" "}
                  {[
                    ...(kneipe.entertainment_optionen ?? []).map(
                      (o: string) => dict.optionen.entertainmentOptionen[o as keyof typeof dict.optionen.entertainmentOptionen]
                    ),
                    kneipe.entertainment_sonstiges,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </>
              )}
            </p>
          </div>
        )}

        <div>
          <h3 className="opacity-60 text-xs uppercase tracking-wide mb-1">
            {dict.kneipeForm.oeffnungszeitenLabel}
          </h3>
          {WOCHENTAGE.some((tag) =>
            istTagBekannt(kneipe.oeffnungszeiten?.[tag])
          ) ? (
            <ul>
              {WOCHENTAGE.map((tag) => {
                const eintrag = kneipe.oeffnungszeiten?.[tag];
                return (
                  <li key={tag} className="flex justify-between gap-4">
                    <span className="opacity-70">
                      {dict.oeffnungszeiten[tag]}
                    </span>
                    {istTagBekannt(eintrag) ? (
                      <span>
                        {eintrag.geschlossen
                          ? dict.oeffnungszeiten.geschlossen
                          : `${eintrag.von} – ${eintrag.bis}`}
                      </span>
                    ) : (
                      <span className="opacity-60 inline-flex items-center gap-1">
                        <UhrUnbekanntIcon size={13} />
                        {dict.oeffnungszeiten.unbekannt}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="opacity-60 inline-flex items-center gap-1.5">
              <UhrUnbekanntIcon size={14} />
              {dict.kneipenListe.unbekanntBadge}
            </p>
          )}
        </div>

        {(kneipe.webseite || kneipe.instagram) && (
          <div>
            <h3 className="opacity-60 text-xs uppercase tracking-wide mb-1">
              Links
            </h3>
            <div className="flex flex-col gap-1">
              {kneipe.webseite && (
                <a
                  href={kneipe.webseite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brass-400 underline"
                >
                  {dict.kneipeForm.webseiteLabel}
                </a>
              )}
              {kneipe.instagram && (
                <a
                  href={kneipe.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brass-400 underline"
                >
                  {dict.kneipeForm.instagramLabel}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-bar-700 pt-6 mb-8">
        <h2 className="font-display font-bold text-xl mb-4">
          {dict.kneipeDetail.bewertenTitel}
        </h2>
        {user ? (
          <RatingForm
            kneipeId={kneipe.id}
            bestehendeBewertung={
              eigeneBewertung
                ? {
                    rating: eigeneBewertung.rating,
                    kommentar: eigeneBewertung.kommentar,
                    positive_aspekte: eigeneBewertung.positive_aspekte,
                    negative_aspekte: eigeneBewertung.negative_aspekte,
                  }
                : undefined
            }
          />
        ) : (
          <p className="text-sm opacity-80">{dict.kneipeDetail.bitteAnmelden}</p>
        )}
      </div>

      <div className="border-t border-bar-700 pt-6">
        <h2 className="font-display font-bold text-xl mb-4">
          {dict.kneipeDetail.bewertungenTitel}
        </h2>
        {bewertungen && bewertungen.length > 0 ? (
          <ul className="flex flex-col gap-4">
            {bewertungen.map((b: any) => {
              const istOeffentlich = b.profiles?.profil_oeffentlich === true;
              const anzeigeName = istOeffentlich
                ? b.profiles?.display_name ?? dict.kneipeDetail.anonym
                : dict.kneipeDetail.anonym;

              return (
                <li key={b.id} className="bg-bar-800 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="flex items-center gap-2 font-semibold text-brass-400">
                      {istOeffentlich && b.profiles?.avatar_url && (
                        <img
                          src={b.profiles.avatar_url}
                          alt=""
                          className="w-6 h-6 rounded-full object-cover"
                        />
                      )}
                      {anzeigeName}
                    </span>
                    <span className="flex items-center gap-3 text-sm">
                      <span className="flex items-center gap-1">
                        <BeerMugIcon gefuellt size={16} />
                        {b.rating}
                      </span>
                      {b.user_id !== user?.id && (
                        <MeldenKnopf
                          art="bewertung"
                          zielId={b.id}
                          verfasserId={b.user_id}
                          eingeloggt={!!user}
                        />
                      )}
                    </span>
                  </div>

                  {(b.positive_aspekte?.length > 0 ||
                    b.negative_aspekte?.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {(b.positive_aspekte ?? []).map((a: string) => (
                        <span
                          key={`p-${a}`}
                          className="text-xs bg-felt/30 border border-felt text-cream rounded-full px-2 py-0.5"
                        >
                          + {a}
                        </span>
                      ))}
                      {(b.negative_aspekte ?? []).map((a: string) => (
                        <span
                          key={`n-${a}`}
                          className="text-xs bg-warn/20 border border-warn text-cream rounded-full px-2 py-0.5"
                        >
                          − {a}
                        </span>
                      ))}
                    </div>
                  )}

                  {b.kommentar && (
                    <p className="text-sm opacity-90">{b.kommentar}</p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm opacity-70">{dict.kneipeDetail.ersteBewertung}</p>
        )}
      </div>

      <div className="mt-10 pt-4 border-t border-bar-700">
        <MeldenKnopf art="kneipe" zielId={kneipe.id} eingeloggt={!!user} mitText />
      </div>
    </div>
  );
}
