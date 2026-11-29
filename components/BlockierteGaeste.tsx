"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

type Eintrag = {
  blockiert: string;
  created_at: string;
  profiles: { display_name: string | null; profil_oeffentlich: boolean | null } | null;
};

// Liste der blockierten Gäste im Profil (migration_blockieren.sql). Taucht
// nur auf, wenn man jemanden blockiert hat.
export default function BlockierteGaeste() {
  const supabase = createClient();
  const { dict, locale } = useTranslation();
  const t = dict.blockiert;

  const [eintraege, setEintraege] = useState<Eintrag[]>([]);
  const [fehler, setFehler] = useState(false);

  useEffect(() => {
    supabase
      .from("blockierungen")
      // "!blockiert": zwei Verbindungen zu profiles (blockierer, blockiert)
      .select("blockiert, created_at, profiles!blockiert(display_name, profil_oeffentlich)")
      .order("created_at", { ascending: false })
      .then(({ data }) => setEintraege((data as unknown as Eintrag[]) ?? []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function aufheben(id: string) {
    setFehler(false);
    const { error } = await supabase
      .from("blockierungen")
      .delete()
      .eq("blockiert", id);
    if (error) {
      setFehler(true);
      return;
    }
    setEintraege((alt) => alt.filter((e) => e.blockiert !== id));
  }

  if (eintraege.length === 0) return null;

  const datum = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div>
      <h2 className="text-sm font-semibold text-brass-400 mb-1">{t.titel}</h2>
      <p className="text-xs opacity-70 mb-3">{t.hinweis}</p>
      <ul className="flex flex-col gap-2">
        {eintraege.map((e) => (
          <li
            key={e.blockiert}
            className="flex items-center justify-between gap-3 bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 text-sm"
          >
            <span>
              {e.profiles?.profil_oeffentlich && e.profiles.display_name
                ? e.profiles.display_name
                : t.anonym}
              <span className="text-xs opacity-60">
                {" "}
                · {t.seit} {datum.format(new Date(e.created_at))}
              </span>
            </span>
            <button
              type="button"
              onClick={() => aufheben(e.blockiert)}
              className="text-xs text-brass-500 underline shrink-0"
            >
              {t.aufheben}
            </button>
          </li>
        ))}
      </ul>
      {fehler && <p className="text-warn text-xs mt-2">{t.fehler}</p>}
    </div>
  );
}
