import { seitenMetadaten } from "@/lib/seo";
import { getServerDictionary } from "@/lib/i18n/server";

export function generateMetadata() {
  return seitenMetadaten("ueber");
}

export default function UeberPage() {
  const dict = getServerDictionary();

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-6">
        {dict.ueber.titel}
      </h1>

      {dict.ueber.einleitung.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-3">
        {dict.ueber.motivationTitel}
      </h2>
      {dict.ueber.motivationText.map((absatz, i) => (
        <p key={i} className="mb-4 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-3 mt-8">
        {dict.ueber.kontaktTitel}
      </h2>
      <p className="opacity-90">
        {dict.ueber.kontaktText}{" "}
        {/* Ohne mailto-Link: Adresse bewusst als "[ät]" geschrieben (Spamschutz) */}
        <span className="text-brass-400">{dict.ueber.kontaktEmail}</span>
      </p>
    </div>
  );
}
