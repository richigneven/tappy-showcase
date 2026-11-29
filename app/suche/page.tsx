"use client";

import { useTranslation } from "@/lib/i18n/LocaleProvider";
import VorschlagFinder from "@/components/VorschlagFinder";

// Hinter der Lupe: persönlicher Kneipen-Vorschlag "Was passt zu mir?"
// (Schritte 4-6 in IDEEN.md). Später evtl. zusätzlich ein Icon auf der Karte.
export default function SuchePage() {
  const { dict } = useTranslation();

  return (
    <div className="max-w-lg mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-2">
        {dict.vorschlag.titel}
      </h1>
      <p className="text-sm opacity-80 mb-6">{dict.vorschlag.einleitung}</p>
      <VorschlagFinder />
    </div>
  );
}
