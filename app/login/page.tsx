"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import { sicheresZiel } from "@/lib/kneipeEntwurf";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const { dict } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Wohin nach dem Login (z. B. zurück zum Kneipen-Entwurf)
  const [weiter, setWeiter] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setWeiter(sicheresZiel(params.get("weiter")));
    if (params.get("fehler") === "bestaetigung") {
      setError(dict.login.fehlerBestaetigung);
    }
  }, [dict]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (error) {
      setError(
        error.message === "Invalid login credentials"
          ? dict.login.falscheDaten
          : error.message
      );
      return;
    }

    router.push(weiter ?? "/");
    router.refresh();
  }

  return (
    <div className="max-w-sm mx-auto px-4 py-16">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-6">
        {dict.login.titel}
      </h1>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          {dict.login.email}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          {dict.login.passwort}
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>

        <Link
          href="/passwort-vergessen"
          className="text-sm text-brass-500 underline self-start"
        >
          {dict.login.passwortVergessen}
        </Link>

        {error && <p className="text-warn text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="bg-brass-500 text-bar-950 font-semibold rounded-full py-2 mt-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
        >
          {loading ? dict.login.buttonLoading : dict.login.button}
        </button>
      </form>

      <p className="text-sm mt-6 opacity-80">
        {dict.login.keinKonto}{" "}
        <Link
          href={weiter ? `/register?weiter=${encodeURIComponent(weiter)}` : "/register"}
          className="text-brass-500 underline"
        >
          {dict.login.jetztRegistrieren}
        </Link>
      </p>
    </div>
  );
}
