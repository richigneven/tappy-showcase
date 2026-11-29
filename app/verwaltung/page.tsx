import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { seitenMetadaten } from "@/lib/seo";
import { getServerDictionary } from "@/lib/i18n/server";
import VerwaltungMeldungen from "@/components/VerwaltungMeldungen";

export function generateMetadata() {
  return seitenMetadaten("verwaltung", { privat: true });
}

// Meldungen bearbeiten - nur für Admins (Tabelle admins,
// migration_verwaltung.sql). Alle anderen bekommen eine 404.
export default async function VerwaltungPage() {
  const supabase = createClient();
  const dict = getServerDictionary();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  const { data: istAdmin } = await supabase.rpc("ist_admin");
  if (istAdmin !== true) notFound();

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.verwaltung.titel}
      </h1>
      <p className="text-sm opacity-80 mb-6">{dict.verwaltung.einleitung}</p>
      <VerwaltungMeldungen />
    </div>
  );
}
