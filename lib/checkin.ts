// Einchecken nur direkt vor Ort: höchstens so weit von der Kneipe entfernt.
// Die Ungenauigkeit des Standorts (drinnen oft 30-100 m) wird bis
// MAX_GENAUIGKEIT_M zugunsten des Nutzers abgezogen.
export const CHECKIN_RADIUS_M = 150;
export const MAX_GENAUIGKEIT_M = 100;

export function istVorOrt(entfernungMeter: number, genauigkeitMeter: number): boolean {
  return entfernungMeter - Math.min(genauigkeitMeter, MAX_GENAUIGKEIT_M) <= CHECKIN_RADIUS_M;
}
