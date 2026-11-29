// Vergleichsform für die Suche: klein, ohne Akzente und Umlaut-Punkte
// ("Café Bräu" → "cafe brau", "Straße" → "strasse"). Entspricht grob
// tappy_suchform() in der Datenbank (migration_suche_ohne_akzente.sql).
const SONDERZEICHEN: Record<string, string> = {
  ß: "ss",
  ø: "o",
  æ: "ae",
  œ: "oe",
  ł: "l",
  đ: "d",
  ð: "d",
  þ: "th",
  ı: "i",
};

export function suchform(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[ßøæœłđðþı]/g, (z) => SONDERZEICHEN[z] ?? z);
}
