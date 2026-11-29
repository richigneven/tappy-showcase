"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LocaleProvider";
import BelohnungsDialog from "@/components/BelohnungsDialog";
import { sichererRuecksprung } from "@/lib/feedback";

type Kategorie = "fehler" | "idee" | "lob";
const KATEGORIEN: Kategorie[] = ["fehler", "idee", "lob"];

export default function FeedbackPage() {
  const router = useRouter();
  const { dict, locale } = useTranslation();
  const [von, setVon] = useState<string | null>(null);
  const [kategorie, setKategorie] = useState<Kategorie | null>(null);
  const [nachricht, setNachricht] = useState("");
  const [email, setEmail] = useState("");
  // Honeypot - bleibt bei Menschen leer
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [gesendet, setGesendet] = useState(false);

  useEffect(() => {
    setVon(new URLSearchParams(window.location.search).get("von"));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!kategorie) {
      setFehler(dict.feedback.fehlerKategorie);
      return;
    }
    if (!nachricht.trim()) {
      setFehler(dict.feedback.fehlerNachricht);
      return;
    }
    setLoading(true);
    setFehler(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kategorie,
          nachricht,
          email,
          seite: von ?? "/feedback",
          sprache: locale,
          website,
        }),
      });
      if (res.status === 429) {
        setFehler(dict.feedback.fehlerZuViele);
      } else if (!res.ok) {
        setFehler(dict.feedback.fehlerAllgemein);
      } else {
        setGesendet(true);
      }
    } catch {
      setFehler(dict.feedback.fehlerAllgemein);
    }
    setLoading(false);
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.feedback.titel}
      </h1>
      <p className="text-sm opacity-80 mb-6">{dict.feedback.einleitung}</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <span className="block mb-2 text-sm font-semibold">
            {dict.feedback.kategorieLabel}
          </span>
          <div className="flex flex-wrap gap-2">
            {KATEGORIEN.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKategorie(k)}
                aria-pressed={kategorie === k}
                className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                  kategorie === k
                    ? "border-brass-500 bg-brass-500 text-bar-950 font-semibold"
                    : "border-bar-700 text-cream/80 hover:border-brass-500"
                }`}
              >
                {dict.feedback.kategorien[k]}
              </button>
            ))}
          </div>
        </div>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{dict.feedback.nachrichtLabel}</span>
          <textarea
            value={nachricht}
            onChange={(e) => setNachricht(e.target.value)}
            rows={6}
            maxLength={5000}
            placeholder={dict.feedback.nachrichtPlaceholder}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-semibold">{dict.feedback.emailLabel}</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={320}
            placeholder={dict.feedback.emailPlaceholder}
            className="bg-bar-800 border border-bar-700 rounded-lg px-3 py-2 focus-visible:border-brass-500"
          />
          <span className="text-xs opacity-60">{dict.feedback.emailHinweis}</span>
        </label>

        {/* Für Menschen unsichtbar, Bots füllen es gern aus */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute -left-[9999px] w-px h-px opacity-0"
        />

        {fehler && <p className="text-warn text-sm">{fehler}</p>}

        <button
          type="submit"
          disabled={loading}
          className="self-start bg-brass-500 text-bar-950 font-semibold rounded-full px-5 py-2 hover:bg-brass-400 transition-colors disabled:opacity-50"
        >
          {loading ? dict.feedback.buttonLoading : dict.feedback.button}
        </button>
      </form>

      {gesendet && (
        <BelohnungsDialog
          art="feedback"
          onSchliessen={() => router.push(sichererRuecksprung(von))}
        />
      )}
    </div>
  );
}
