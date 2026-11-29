import { seitenMetadaten } from "@/lib/seo";
import { getServerDictionary } from "@/lib/i18n/server";

export function generateMetadata() {
  return seitenMetadaten("impressum");
}

export default function ImpressumPage() {
  const dict = getServerDictionary();

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-6">
        {dict.impressum.titel}
      </h1>


      <h2 className="font-display font-bold text-xl mb-2">
        {dict.impressum.diensteanbieterTitel}
      </h2>
      <p className="mb-6 opacity-90">
        {dict.impressum.diensteanbieterZeilen.map((zeile, i) => (
          <span key={i}>
            {zeile}
            <br />
          </span>
        ))}
      </p>

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.impressum.kontaktTitel}
      </h2>
      <p className="mb-6 opacity-90">
        {dict.impressum.kontaktZeilen.map((zeile, i) => (
          <span key={i}>
            {zeile}
            <br />
          </span>
        ))}
      </p>

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.impressum.verantwortlichTitel}
      </h2>
      <p className="mb-6 opacity-90">
        {dict.impressum.verantwortlichZeilen.map((zeile, i) => (
          <span key={i}>
            {zeile}
            <br />
          </span>
        ))}
      </p>

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.impressum.haftungTitel}
      </h2>
      {dict.impressum.haftungText.map((absatz, i) => (
        <p key={i} className="mb-4 opacity-90">
          {absatz}
        </p>
      ))}
    </div>
  );
}
