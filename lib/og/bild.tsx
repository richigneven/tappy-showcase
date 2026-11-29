// Gemeinsames für die Vorschaubilder beim Teilen (Open Graph, 1200×630):
// Schriften (Fraunces wie das Logo, Inter wie der Fließtext; beide SIL Open
// Font License, siehe OFL-*.txt) und Farben aus tailwind.config.ts.
export const BILD_GROESSE = { width: 1200, height: 630 };

export const FARBEN = {
  hintergrund: "#14100D",
  flaeche: "#1C1512",
  linie: "#3D2F26",
  messing: "#C89B3C",
  messingHell: "#D9B166",
  creme: "#EDE6D6",
};

export async function ladeSchriften() {
  const [schwer, halb, text] = await Promise.all([
    fetch(new URL("./fraunces-900.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("./fraunces-600.woff", import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL("./inter-400.woff", import.meta.url)).then((r) => r.arrayBuffer()),
  ]);
  return [
    { name: "Fraunces", data: schwer, weight: 900 as const, style: "normal" as const },
    { name: "Fraunces", data: halb, weight: 600 as const, style: "normal" as const },
    { name: "Inter", data: text, weight: 400 as const, style: "normal" as const },
  ];
}
