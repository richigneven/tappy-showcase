import { seitenMetadaten } from "@/lib/seo";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import ProfilForm from "@/components/ProfilForm";
import MeineCheckins from "@/components/MeineCheckins";
import KontoLoeschen from "@/components/KontoLoeschen";
import BlockierteGaeste from "@/components/BlockierteGaeste";
import BenachrichtigungenEinstellungen from "@/components/BenachrichtigungenEinstellungen";
import GlassMarkerIcon from "@/components/GlassMarkerIcon";
import BeerMugIcon from "@/components/BeerMugIcon";
import { getServerDictionary } from "@/lib/i18n/server";
import { flaggeZuLand } from "@/lib/flaggen";

export function generateMetadata() {
  return seitenMetadaten("profil", { privat: true });
}

export default async function ProfilPage() {
  const supabase = createClient();
  const dict = getServerDictionary();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    // Eigenes Profil mit privaten Spalten (migration_profil_privat.sql)
    .rpc("eigenes_profil")
    .maybeSingle<Profile>();

  // Name der Stammkneipe für die Anzeige im Profil
  const { data: stammkneipe } = profile?.stammkneipe_id
    ? await supabase
        .from("kneipen")
        .select("id, name, adresse, lat, lng")
        .eq("id", profile.stammkneipe_id)
        .single()
    : { data: null };

  const { count: kneipenEingetragen } = await supabase
    .from("kneipen")
    .select("*", { count: "exact", head: true })
    .eq("erstellt_von", user.id);

  const { count: kneipenBewertet } = await supabase
    .from("bewertungen")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id);

  const { data: eigeneLaender } = await supabase
    .from("kneipen")
    .select("land")
    .eq("erstellt_von", user.id)
    .not("land", "is", null);
  const laenderEingetragen = Array.from(
    new Set((eigeneLaender ?? []).map((k) => k.land as string))
  );

  const { data: bewerteteLaender } = await supabase
    .from("bewertungen")
    .select("kneipen(land)")
    .eq("user_id", user.id);
  const laenderBewertet = Array.from(
    new Set(
      (bewerteteLaender ?? [])
        .map((b: any) => b.kneipen?.land as string | undefined)
        .filter((l): l is string => !!l)
    )
  );

  const { count: checkins } = await supabase
    .from("checkins")
    .select("*", { count: "exact", head: true })
    .eq("user_id", user.id);

  // Admins (migration_verwaltung.sql) bekommen einen Link zu den Meldungen.
  // Fehlt die Funktion noch, bleibt der Link einfach weg.
  const { data: istAdmin } = await supabase.rpc("ist_admin");

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.profil.titel}
      </h1>
      {istAdmin === true && (
        <Link
          href="/verwaltung"
          className="inline-block mb-4 text-sm bg-warn text-cream font-semibold rounded-lg px-3 py-1.5"
        >
          {dict.verwaltung.zurVerwaltung}
        </Link>
      )}
      <p className="text-sm opacity-80 mb-6">
        {dict.profil.beschreibungstext}
      </p>

      <div className="mb-8">
        <h2 className="text-sm font-semibold text-brass-400 mb-2">
          {dict.profil.statistikTitel}
        </h2>
        <div className="grid grid-cols-2 gap-2">
          <Kachel
            bild={<GlassMarkerIcon art="bier" gefuellt size={30} />}
            wert={kneipenEingetragen ?? 0}
            label={dict.profil.kneipenEingetragen}
            leer={dict.profil.kneipenEingetragenLeer}
            leerLink="/kneipen/neu"
          />
          <Kachel
            bild={<BeerMugIcon gefuellt size={26} />}
            wert={kneipenBewertet ?? 0}
            label={dict.profil.kneipenBewertet}
            leer={dict.profil.kneipenBewertetLeer}
            leerLink="/"
          />
          <div className="col-span-2">
            <Kachel
              bild={<span className="text-2xl">📍</span>}
              wert={checkins ?? 0}
              label={dict.profil.checkins}
              leer={dict.profil.checkinsLeer}
              leerLink="/"
            />
          </div>
          <Kachel
            bild={<span className="text-2xl">🗺️</span>}
            wert={laenderEingetragen.length}
            label={dict.profil.laenderEingetragen}
            laender={laenderEingetragen}
          />
          <Kachel
            bild={<span className="text-2xl">🌍</span>}
            wert={laenderBewertet.length}
            label={dict.profil.laenderBewertet}
            laender={laenderBewertet}
          />
        </div>
      </div>

      <ProfilForm
        userId={user.id}
        profile={profile}
        email={user.email}
        stammkneipe={stammkneipe}
      />

      <div className="mt-8">
        <MeineCheckins userId={user.id} />
      </div>

      <div className="mt-8">
        <BenachrichtigungenEinstellungen userId={user.id} stammkneipe={stammkneipe} />
      </div>

      <div className="mt-8 empty:hidden">
        <BlockierteGaeste />
      </div>

      <Link
        href="/neues-passwort"
        className="inline-block mt-8 text-sm text-brass-500 underline"
      >
        {dict.profil.passwortAendern}
      </Link>

      <div className="mt-12 pt-6 border-t border-bar-700">
        <KontoLoeschen userId={user.id} />
      </div>
    </div>
  );
}

// Eine Kachel der Statistik: Bild, große Zahl, Beschriftung.
// Bei 0 ein Tresen-Spruch mit Link statt der Beschriftung,
// bei Ländern darunter die Flaggen (unbekannte Namen als Text).
function Kachel({
  bild,
  wert,
  label,
  leer,
  leerLink,
  laender,
}: {
  bild: React.ReactNode;
  wert: number;
  label: string;
  leer?: string;
  leerLink?: string;
  laender?: string[];
}) {
  return (
    <div className="h-full bg-bar-800 border border-bar-700 rounded-xl px-4 py-3 flex items-start gap-3">
      <div className="w-8 shrink-0 flex justify-center pt-1">{bild}</div>
      <div className="min-w-0">
        <div className="font-display font-bold text-2xl text-brass-500 leading-tight">
          {wert}
        </div>
        {wert === 0 && leer && leerLink ? (
          <Link href={leerLink} className="block text-xs leading-snug text-brass-400 underline">
            {leer}
          </Link>
        ) : (
          <div className="text-xs opacity-70">{label}</div>
        )}
        {laender && laender.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1 text-lg leading-none">
            {laender.map((land) => {
              const flagge = flaggeZuLand(land);
              return flagge ? (
                <span key={land} title={land}>
                  {flagge}
                </span>
              ) : (
                <span key={land} className="text-[10px] opacity-70 self-center">
                  {land}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
