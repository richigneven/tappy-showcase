// Link zur Feedback-Seite, der die aktuelle Seite mitgibt - so wissen wir
// später, wo ein Fehler aufgetreten ist, und es geht danach dorthin zurück.
export function feedbackLink(aktuelleSeite: string | null): string {
  if (!aktuelleSeite || aktuelleSeite === "/feedback") return "/feedback";
  return `/feedback?von=${encodeURIComponent(aktuelleSeite)}`;
}

// Nur interne Pfade als Rücksprungziel zulassen (kein Weiterleiten auf
// fremde Seiten über einen manipulierten Link).
export function sichererRuecksprung(von: string | null): string {
  if (!von || !von.startsWith("/") || von.startsWith("//")) return "/";
  return von;
}
