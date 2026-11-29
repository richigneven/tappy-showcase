"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import GeschmackEditor from "@/components/GeschmackEditor";
import { geschmackAlsSpalten, geschmackAusProfil } from "@/lib/geschmack";
import type { Profile } from "@/lib/types";

export default function GeschmackEinrichten({
  userId,
  profile,
}: {
  userId: string;
  profile: Profile | null;
}) {
  const router = useRouter();
  const supabase = createClient();
  const { dict } = useTranslation();
  const t = dict.geschmack;

  const [geschmack, setGeschmack] = useState(() => geschmackAusProfil(profile));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function weiter() {
    router.push("/");
    router.refresh();
  }

  async function speichern() {
    setLoading(true);
    setError(null);
    const { error: updateError } = await supabase
      .from("profiles")
      .update(geschmackAlsSpalten(geschmack))
      .eq("id", userId);
    setLoading(false);
    if (updateError) {
      setError(`${t.fehler} ${updateError.message}`);
      return;
    }
    weiter();
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {t.titel}
      </h1>
      <p className="text-sm opacity-80 mb-8">{t.einleitung}</p>

      <GeschmackEditor wert={geschmack} onChange={setGeschmack} />

      {error && <p className="text-warn text-sm mt-6">{error}</p>}

      <div className="flex flex-wrap items-center gap-4 mt-8">
        <button
          type="button"
          onClick={speichern}
          disabled={loading}
          className="bg-brass-500 text-bar-950 font-semibold rounded-full px-5 py-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
        >
          {loading ? t.speichernLoading : t.speichern}
        </button>
        <button
          type="button"
          onClick={weiter}
          disabled={loading}
          className="text-sm text-cream/70 underline"
        >
          {t.ueberspringen}
        </button>
      </div>
    </div>
  );
}
