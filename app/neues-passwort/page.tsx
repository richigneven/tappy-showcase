"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

export default function NeuesPasswortPage() {
  const supabase = createClient();
  const { dict } = useTranslation();

  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [passwort, setPasswort] = useState("");
  const [passwortWiederholen, setPasswortWiederholen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [erfolg, setErfolg] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setHasSession(!!user);
      setCheckingSession(false);
    });
  }, [supabase]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (passwort !== passwortWiederholen) {
      setError(dict.neuesPasswort.fehlerNichtGleich);
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: passwort });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    setErfolg(true);
  }

  if (checkingSession) {
    return null;
  }

  if (!hasSession) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16 text-center">
        <p className="opacity-90 mb-4">{dict.neuesPasswort.fehlerKeineSession}</p>
        <Link href="/passwort-vergessen" className="text-brass-500 underline">
          {dict.neuesPasswort.fehlerKeineSessionLink}
        </Link>
      </div>
    );
  }

  if (erfolg) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-brass-500 mb-3">
          {dict.neuesPasswort.erfolgTitel}
        </h1>
        <p className="opacity-90 mb-6">{dict.neuesPasswort.erfolgText}</p>
        <Link href="/" className="text-brass-500 underline">
          {dict.neuesPasswort.weiterZurKarte}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-sm mx-auto px-4 py-16">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.neuesPasswort.titel}
      </h1>
      <p className="text-sm opacity-80 mb-6">
        {dict.neuesPasswort.beschreibungstext}
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          {dict.neuesPasswort.neuesPasswortLabel}
          <input
            type="password"
            required
            minLength={6}
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {dict.neuesPasswort.passwortWiederholenLabel}
          <input
            type="password"
            required
            minLength={6}
            value={passwortWiederholen}
            onChange={(e) => setPasswortWiederholen(e.target.value)}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>

        {error && <p className="text-warn text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-brass-500 text-bar-950 font-semibold rounded-full py-2 mt-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
        >
          {loading ? dict.neuesPasswort.buttonLoading : dict.neuesPasswort.button}
        </button>
      </form>
    </div>
  );
}
