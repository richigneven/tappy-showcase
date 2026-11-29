"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import BelohnungsDialog from "@/components/BelohnungsDialog";

// Nach dem Anlegen leitet KneipeForm mit ?belohnung=eintragen auf die
// Detailseite weiter - hier erscheint dann der Spruch. Beim Schließen wird
// der Parameter entfernt, damit ein Neuladen ihn nicht erneut zeigt.
export default function BelohnungNachEintragen() {
  const router = useRouter();
  const pathname = usePathname();
  const [offen, setOffen] = useState(true);

  if (!offen) return null;

  return (
    <BelohnungsDialog
      art="eintragen"
      onSchliessen={() => {
        setOffen(false);
        router.replace(pathname);
      }}
    />
  );
}
