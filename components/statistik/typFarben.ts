// Feste Farben je Kneipentyp für die Statistik (dunkler Hintergrund).
// Reihenfolge und Werte mit dem Farbprüfer validiert (Kontrast >= 3:1,
// unterscheidbar auch bei Farbsehschwäche) - nicht einzeln austauschen.
export const STATISTIK_TYPEN = ["pub", "bar", "biergarten", "club"] as const;
export type StatistikTyp = (typeof STATISTIK_TYPEN)[number];

export const TYP_FARBEN: Record<StatistikTyp, string> = {
  pub: "#3987e5",
  bar: "#d95926",
  biergarten: "#199e70",
  club: "#c98500",
};
