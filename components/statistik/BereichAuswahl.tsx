"use client";

import { useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n/LocaleProvider";

// Auswahl oben auf /statistik: Welt, Kontinente als Chips, Länder im
// Auswahlfeld - bei "Welt" alle (nach Kontinent gruppiert), sonst nur die
// des gewählten Kontinents (bzw. des Kontinents des gewählten Landes). Die Ländernamen kommen fertig übersetzt und sortiert vom
// Server - Browser und Server übersetzen sie sonst leicht unterschiedlich
// (Fehler "Text content does not match server-rendered HTML").
export default function BereichAuswahl({
  aktuell,
  kontinente,
  laender,
  regionen = [],
}: {
  aktuell: string;
  kontinente: string[];
  laender: { code: string; name: string; kontinent: string }[];
  // z. B. US-Bundesstaaten: zweites Auswahlfeld, sobald das Land gewählt ist
  regionen?: { code: string; land: string; name: string }[];
}) {
  const router = useRouter();
  const { dict } = useTranslation();
  const t = dict.statistik;
  const waehle = (bereich: string) => router.push(`/statistik?bereich=${bereich}`);

  const chips = ["welt", ...kontinente];
  const aktuelleRegion = regionen.find((r) => r.code === aktuell);
  const aktuellesLand = aktuelleRegion?.land ?? aktuell;
  const landEintrag = laender.find((l) => l.code === aktuellesLand);
  const istLand = !!landEintrag;
  // Kontinent, dessen Länder die Liste zeigt (null = Welt, alle)
  const kontinentFilter = kontinente.includes(aktuell) ? aktuell : landEintrag?.kontinent ?? null;
  const kontinentName = (k: string) => t.kontinente[k as keyof typeof t.kontinente] ?? k;
  const regionenDesLands = regionen.filter((r) => r.land === aktuellesLand);

  return (
    <div className="flex flex-wrap items-center gap-2 mb-8">
      {chips.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={aktuell === c}
          onClick={() => waehle(c)}
          className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
            aktuell === c
              ? "bg-brass-500 border-brass-500 text-bar-950 font-semibold"
              : istLand && c === kontinentFilter
                ? "border-brass-500 text-brass-400"
                : "border-bar-700 text-cream/80 hover:border-brass-500"
          }`}
        >
          {c === "welt" ? t.bereichWelt : kontinentName(c)}
        </button>
      ))}
      <select
        value={istLand ? aktuellesLand : ""}
        onChange={(e) => e.target.value && waehle(e.target.value)}
        aria-label={t.landWaehlen}
        className={`rounded-full text-sm border px-3 py-1.5 bg-bar-900 ${
          istLand ? "border-brass-500 text-brass-400" : "border-bar-700 text-cream/80"
        }`}
      >
        <option value="">{t.landWaehlen}</option>
        {kontinentFilter
          ? laender
              .filter((l) => l.kontinent === kontinentFilter)
              .map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))
          : kontinente.map((k) => (
              <optgroup key={k} label={kontinentName(k)}>
                {laender
                  .filter((l) => l.kontinent === k)
                  .map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.name}
                    </option>
                  ))}
              </optgroup>
            ))}
      </select>
      {regionenDesLands.length > 0 && (
        <select
          value={aktuelleRegion ? aktuell : aktuellesLand}
          onChange={(e) => waehle(e.target.value)}
          aria-label={t.regionWaehlen}
          className={`rounded-full text-sm border px-3 py-1.5 bg-bar-900 ${
            aktuelleRegion ? "border-brass-500 text-brass-400" : "border-bar-700 text-cream/80"
          }`}
        >
          <option value={aktuellesLand}>{t.ganzesLand}</option>
          {regionenDesLands.map((r) => (
            <option key={r.code} value={r.code}>
              {r.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
