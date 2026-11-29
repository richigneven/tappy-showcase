// Legt eine Datei auf dem Branch "feedback" ab (Feedback und Meldungen),
// damit Claude sie per `git fetch` lesen kann. Läuft nur auf dem Server.
export async function imFeedbackBranchAblegen(
  pfad: string,
  inhalt: string,
  commitNachricht: string,
  logPraefix: string
): Promise<boolean> {
  // In Vercel heißt die Variable "Github_feedback_token" (lässt sich dort
  // nicht umbenennen) - beide Schreibweisen akzeptieren.
  const token =
    process.env.GITHUB_FEEDBACK_TOKEN ?? process.env.Github_feedback_token;
  const repo = process.env.GITHUB_FEEDBACK_REPO ?? "richigneven/tappy";
  if (!token) {
    console.error(`${logPraefix}: GITHUB_FEEDBACK_TOKEN fehlt in dieser Umgebung`);
    return false;
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${repo}/contents/${pfad}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "Tappy-Feedback",
        },
        body: JSON.stringify({
          message: commitNachricht,
          content: Buffer.from(inhalt, "utf-8").toString("base64"),
          branch: "feedback",
        }),
      }
    );
    if (!res.ok) {
      // Landet in den Vercel-Logs - der Token selbst wird nicht ausgegeben
      console.error(
        `${logPraefix}: GitHub antwortete mit HTTP ${res.status}`,
        (await res.text()).slice(0, 500)
      );
    }
    return res.ok;
  } catch (err) {
    console.error(`${logPraefix}: GitHub-Anfrage fehlgeschlagen`, err);
    return false;
  }
}

// Einfache Begrenzung pro IP. Liegt nur im Speicher der jeweiligen
// Serverless-Instanz, ist also kein harter Schutz - hält aber
// versehentliches Mehrfachsenden und simple Skripte ab.
export function begrenzer(limitProMinute: number) {
  const letzteAnfragen = new Map<string, number[]>();
  return function zuVieleAnfragen(ip: string): boolean {
    const jetzt = Date.now();
    const kuerzlich = (letzteAnfragen.get(ip) ?? []).filter(
      (t) => jetzt - t < 60_000
    );
    kuerzlich.push(jetzt);
    letzteAnfragen.set(ip, kuerzlich);
    return kuerzlich.length > limitProMinute;
  };
}
