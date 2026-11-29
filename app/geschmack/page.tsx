import { seitenMetadaten } from "@/lib/seo";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import GeschmackEinrichten from "@/components/GeschmackEinrichten";

// Schritt direkt nach der Registrierung: Geschmacksprofil einstellen oder
// überspringen. Später jederzeit im Profil änderbar.
export function generateMetadata() {
  return seitenMetadaten("geschmack", { privat: true });
}

export default async function GeschmackPage() {
  const supabase = createClient();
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

  return <GeschmackEinrichten userId={user.id} profile={profile} />;
}
