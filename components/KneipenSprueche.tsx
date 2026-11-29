"use client";

import { useEffect, useState } from "react";

// Wechselt nach zufällig 2-7 Sekunden zu einem anderen Spruch, damit das
// Warten nicht langweilig wird.
const MIN_ANZEIGE_MS = 2000;
const MAX_ANZEIGE_MS = 7000;

function zufallsIndex(anzahl: number, ausser?: number) {
  if (anzahl < 2) return 0;
  let index = Math.floor(Math.random() * anzahl);
  while (index === ausser) index = Math.floor(Math.random() * anzahl);
  return index;
}

export default function KneipenSprueche({
  sprueche,
}: {
  sprueche: readonly string[];
}) {
  const [index, setIndex] = useState(() => zufallsIndex(sprueche.length));

  useEffect(() => {
    const timer = setTimeout(
      () => setIndex((i) => zufallsIndex(sprueche.length, i)),
      MIN_ANZEIGE_MS + Math.random() * (MAX_ANZEIGE_MS - MIN_ANZEIGE_MS)
    );
    return () => clearTimeout(timer);
  }, [index, sprueche.length]);

  return <>{sprueche[index % sprueche.length]}</>;
}
