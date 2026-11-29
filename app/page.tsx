import { createClient } from "@/lib/supabase/server";
import KartenAnsicht from "@/components/KartenAnsicht";
import type { Kneipe } from "@/lib/types";
import { getServerDictionary } from "@/lib/i18n/server";

export default async function HomePage() {
  const supabase = createClient();
  const dict = getServerDictionary();

  // Kneipen + zugehörige Bewertungen in einem Rutsch laden
  const { data, error } = await supabase
    .from("kneipen")
    .select("*, bewertungen(rating)");

  const { data: fotoZeilen } = await supabase
    .from("kneipen_fotos")
    .select("kneipe_id, storage_path")
    .order("created_at", { ascending: false });

  // Pro Kneipe nur das zuletzt hochgeladene Foto als Titelfoto verwenden
  const titelfotoPfadProKneipe = new Map<string, string>();
  for (const foto of fotoZeilen ?? []) {
    if (!titelfotoPfadProKneipe.has(foto.kneipe_id)) {
      titelfotoPfadProKneipe.set(foto.kneipe_id, foto.storage_path);
    }
  }

  const kneipen: Kneipe[] = (data ?? []).map((k: any) => {
    const ratings: number[] = (k.bewertungen ?? []).map((b: any) => b.rating);
    const durchschnitt =
      ratings.length > 0
        ? ratings.reduce((a, b) => a + b, 0) / ratings.length
        : undefined;

    const titelfotoPfad = titelfotoPfadProKneipe.get(k.id);
    const titelfoto_url = titelfotoPfad
      ? supabase.storage.from("kneipen-fotos").getPublicUrl(titelfotoPfad).data
          .publicUrl
      : undefined;

    return {
      ...k,
      durchschnitts_rating: durchschnitt,
      anzahl_bewertungen: ratings.length,
      titelfoto_url,
    };
  });

  // "isolate" kapselt die hohen z-Indizes der Karte (Leaflet 400+,
  // Filterleiste 1000) in einer eigenen Ebene - sonst liegen sie über dem
  // aufgeklappten Hamburger-Menü der Kopfleiste (z-40) und verdecken es.
  return (
    <div className="h-[calc(100vh-57px)] relative isolate">
      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] bg-warn text-cream px-4 py-2 rounded-lg text-sm">
          {dict.map.ladefehler} {error.message}
        </div>
      )}
      <KartenAnsicht kneipen={kneipen} />
    </div>
  );
}
