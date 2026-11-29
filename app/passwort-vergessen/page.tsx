"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

export default function PasswortVergessenPage() {
  const supabase = createClient();
  const { dict } = useTranslation();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/neues-passwort`,
    });

    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    setDone(true);
  }

  if (done) {
    return (
      <div className="max-w-sm mx-auto px-4 py-16 text-center">
        <h1 className="font-display font-bold text-2xl text-brass-500 mb-3">
          {dict.passwortVergessen.gesendetTitel}
        </h1>
        <p className="opacity-90">{dict.passwortVergessen.gesendetText}</p>
      </div>
    );
  }

  return (
    <div className="max-w-sm mx-auto px-4 py-16">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.passwortVergessen.titel}
      </h1>
      <p className="text-sm opacity-80 mb-6">
        {dict.passwortVergessen.beschreibungstext}
      </p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          {dict.passwortVergessen.email}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>

        {error && <p className="text-warn text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-brass-500 text-bar-950 font-semibold rounded-full py-2 mt-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
        >
          {loading
            ? dict.passwortVergessen.buttonLoading
            : dict.passwortVergessen.button}
        </button>
      </form>

      <p className="text-sm mt-6 opacity-80">
        <Link href="/login" className="text-brass-500 underline">
          {dict.passwortVergessen.zurueckZumLogin}
        </Link>
      </p>
    </div>
  );
}
