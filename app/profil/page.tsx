import { seitenMetadaten } from "@/lib/seo";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import ProfilForm from "@/components/ProfilForm";
import MeineCheckins from "@/components/MeineCheckins";
import KontoLoeschen from "@/components/KontoLoeschen";
import BlockierteGaeste from "@/components/BlockierteGaeste";
import { getServerDictionary } from "@/lib/i18n/server";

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
        .select("id, name, adresse")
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
  const laenderEingetragen = new Set(
    (eigeneLaender ?? []).map((k) => k.land)
  ).size;

  const { data: bewerteteLaender } = await supabase
    .from("bewertungen")
    .select("kneipen(land)")
    .eq("user_id", user.id);
  const laenderBewertet = new Set(
    (bewerteteLaender ?? [])
      .map((b: any) => b.kneipen?.land)
      .filter(Boolean)
  ).size;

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
          {[
            [kneipenEingetragen ?? 0, dict.profil.kneipenEingetragen],
            [kneipenBewertet ?? 0, dict.profil.kneipenBewertet],
            [laenderEingetragen, dict.profil.laenderEingetragen],
            [laenderBewertet, dict.profil.laenderBewertet],
          ].map(([wert, label], i) => (
            <div
              key={i}
              className="bg-bar-800 border border-bar-700 rounded-lg px-4 py-3"
            >
              <div className="font-display font-bold text-2xl text-brass-500">
                {wert}
              </div>
              <div className="text-xs opacity-70">{label}</div>
            </div>
          ))}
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
