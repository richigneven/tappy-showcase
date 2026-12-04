import { seitenMetadaten } from "@/lib/seo";
import { getServerDictionary } from "@/lib/i18n/server";

export function generateMetadata() {
  return seitenMetadaten("datenschutz");
}

export default function DatenschutzPage() {
  const dict = getServerDictionary();

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="font-display font-bold text-3xl text-brass-500 mb-6">
        {dict.datenschutz.titel}
      </h1>

      {dict.datenschutz.einleitungText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.verantwortlicherTitel}
      </h2>
      <p className="mb-6 opacity-90">
        {dict.datenschutz.verantwortlicherZeilen.map((zeile, i) => (
          <span key={i}>
            {zeile}
            <br />
          </span>
        ))}
      </p>

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.kontoTitel}
      </h2>
      {dict.datenschutz.kontoText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.datenTitel}
      </h2>
      {dict.datenschutz.datenText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.standortTitel}
      </h2>
      {dict.datenschutz.standortText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.kartenTitel}
      </h2>
      {dict.datenschutz.kartenText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.mailTitel}
      </h2>
      {dict.datenschutz.mailText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.fotosTitel}
      </h2>
      {dict.datenschutz.fotosText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.checkinsTitel}
      </h2>
      {dict.datenschutz.checkinsText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.feedbackTitel}
      </h2>
      {dict.datenschutz.feedbackText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.hostingTitel}
      </h2>
      {dict.datenschutz.hostingText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.drittlandTitel}
      </h2>
      {dict.datenschutz.drittlandText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.speicherTitel}
      </h2>
      {dict.datenschutz.speicherText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.meldenTitel}
      </h2>
      {dict.datenschutz.meldenText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.pushTitel}
      </h2>
      {dict.datenschutz.pushText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.speicherdauerTitel}
      </h2>
      {dict.datenschutz.speicherdauerText.map((absatz, i) => (
        <p key={i} className="mb-6 opacity-90">
          {absatz}
        </p>
      ))}

      <h2 className="font-display font-bold text-xl mb-2">
        {dict.datenschutz.rechteTitel}
      </h2>
      {dict.datenschutz.rechteText.map((absatz, i) => (
        <p key={i} className="mb-4 opacity-90">
          {absatz}
        </p>
      ))}
    </div>
  );
}
