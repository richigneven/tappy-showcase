// Wer bekommt heute welche Benachrichtigung? Reine Logik ohne Datenbank,
// damit sie sich testen lässt (tests/benachrichtigungen.test.ts). Den
// Versand macht app/api/benachrichtigungen/senden/route.ts.

// Kalendertag in deutscher Zeit, z. B. "2026-11-29"
export function tagInBerlin(datum: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(datum);
}

// Ruhezeit 23–10 Uhr deutscher Zeit: dann wird nichts verschickt
export function istRuhezeit(datum: Date): boolean {
  const stunde = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(datum)
  );
  return stunde >= 23 || stunde < 10;
}

export type CheckinFuerBenachrichtigung = {
  user_id: string;
  kneipe_id: string | null;
  kneipe_name: string | null;
  created_at: string;
};

export type NachBesuchNachricht = { user_id: string; kneipe_id: string; kneipe_name: string };

// "Nach dem Kneipenbesuch": für jeden, der gestern in einer Tappy-Kneipe
// eingecheckt hat, die er noch nicht bewertet hat – höchstens eine
// Nachricht pro Person (die letzte Kneipe von gestern), nie zweimal für
// dieselbe Kneipe und nicht, wenn heute schon etwas verschickt wurde.
export function nachBesuchFaellig({
  checkins,
  jetzt,
  angemeldet, // Nutzer mit Hauptschalter + Thema an
  bewertet, // "user_id:kneipe_id" der vorhandenen Bewertungen
  schonGeschickt, // "user_id:kneipe_id" früherer Nachrichten zu diesem Thema
  heuteBenachrichtigt, // Nutzer, die heute schon etwas bekommen haben
}: {
  checkins: CheckinFuerBenachrichtigung[];
  jetzt: Date;
  angemeldet: Set<string>;
  bewertet: Set<string>;
  schonGeschickt: Set<string>;
  heuteBenachrichtigt: Set<string>;
}): NachBesuchNachricht[] {
  const gestern = tagInBerlin(new Date(jetzt.getTime() - 24 * 60 * 60 * 1000));
  const neuesteJeNutzer = new Map<string, CheckinFuerBenachrichtigung>();

  for (const c of checkins) {
    if (!c.kneipe_id || !c.kneipe_name) continue; // leere Gläser kann man nicht bewerten
    if (tagInBerlin(new Date(c.created_at)) !== gestern) continue;
    if (!angemeldet.has(c.user_id) || heuteBenachrichtigt.has(c.user_id)) continue;
    const schluessel = `${c.user_id}:${c.kneipe_id}`;
    if (bewertet.has(schluessel) || schonGeschickt.has(schluessel)) continue;
    const bisher = neuesteJeNutzer.get(c.user_id);
    if (!bisher || c.created_at > bisher.created_at) neuesteJeNutzer.set(c.user_id, c);
  }

  return Array.from(neuesteJeNutzer.values()).map((c) => ({
    user_id: c.user_id,
    kneipe_id: c.kneipe_id as string,
    kneipe_name: c.kneipe_name as string,
  }));
}
