// Flaggen-Emoji zu einem Ländernamen. In kneipen.land steht der Name, wie
// Nominatim ihn liefert ("Deutschland", "Mexico", "España" …), kein Code.
// Deshalb lassen wir den Browser alle Codes AA–ZZ in ein paar Sprachen
// benennen und suchen den passenden Namen. Unbekannt -> null.

const SPRACHEN = ["de", "en", "es", "fr", "it", "nl", "pt"];

// Alte Codes, die der Browser noch kennt (DD = DDR, SU = Sowjetunion …) –
// sonst bekäme "Deutschland" die Flagge der DDR
const ALTE_CODES = ["AN", "BU", "CS", "DD", "DY", "FX", "HV", "NH", "RH", "SU", "TP", "UK", "VD", "YD", "YU", "ZR"];

let tabelle: Map<string, string> | null = null;

function codeTabelle(): Map<string, string> {
  if (tabelle) return tabelle;
  tabelle = new Map();
  const buchstaben = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const sprache of SPRACHEN) {
    const namen = new Intl.DisplayNames([sprache], { type: "region", fallback: "none" });
    for (const a of buchstaben) {
      for (const b of buchstaben) {
        if (ALTE_CODES.includes(a + b)) continue;
        const name = namen.of(a + b);
        if (name && !tabelle.has(name.toLowerCase())) tabelle.set(name.toLowerCase(), a + b);
      }
    }
  }
  return tabelle;
}

export function flaggeZuLand(name: string): string | null {
  // Steht doch mal ein Code drin ("DE"), direkt nehmen
  const code = /^[A-Z]{2}$/.test(name) ? name : codeTabelle().get(name.trim().toLowerCase());
  if (!code) return null;
  // Flaggen-Emoji = die beiden Buchstaben als "Regional Indicator"-Zeichen
  return String.fromCodePoint(...[...code].map((z) => 0x1f1e6 + z.charCodeAt(0) - 65));
}
