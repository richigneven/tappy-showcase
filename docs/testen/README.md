# Testen in der Claude-Cloud-Session

In der Cloud-Session sind Supabase, Vercel und die Kartenbilder vom Netzwerk
aus **nicht erreichbar**. Damit Claude Änderungen trotzdem im Browser
ausprobieren kann, gibt es hier ein nachgebautes Supabase und Beispieltests
mit dem vorinstallierten Playwright (Chromium).

```bash
npm install --no-audit --no-fund   # einmal pro Session; danach package-lock.json wieder löschen
docs/testen/start.sh               # Mock-Supabase :54321 + next dev :3000
node docs/testen/beispiel-vorschlaege.js
docs/testen/stop.sh                # immer in einem eigenen Aufruf ausführen
```

- **Angemeldet sein:** Die Tests setzen das Cookie `sb-localhost-auth-token`
  (`base64-` + JSON einer Sitzung, siehe Beispiel). Das Mock beantwortet
  `/auth/v1/user` mit dem Test-Nutzer `u1`.
- **Testdaten anpassen:** direkt in `mock-supabase.js` (Arrays `kneipen`,
  `osm`, `feedback`, Antwort für `/rest/v1/profiles`). Achtung beim Routing:
  `/rest/v1/kneipen_fotos` beginnt auch mit `/rest/v1/kneipen` – deshalb
  wird auf `/rest/v1/kneipen?` geprüft.
- **Kartenbilder/Overpass** im Test per `page.route(...)` abbrechen, sonst
  hängt das Laden.
- **Handy simulieren:** `newContext({ viewport: {width: 400, height: 900},
  isMobile: true, hasTouch: true, geolocation: {...}, permissions: ["geolocation"] })`.
- Nach `next build` muss der Dev-Server neu gestartet werden (beide nutzen
  `.next`). `start.sh` löscht `.next` deshalb vorher.
- `next build` lädt beim ersten Mal die Schriften von Google Fonts; schlägt
  das mit „An error occurred in next/font“ fehl, einfach nochmal bauen.
- Die Meldung „Failed to patch lockfile … reading 'os'“ beim Build ist
  harmlos (nur lokal, wegen der erzeugten package-lock.json).
- **Vorschaubilder/Sitemap prüfen:** `next build` + `next start` (mit den
  Mock-Umgebungsvariablen aus `start.sh`), dann z. B.
  `curl localhost:3000/kneipen/k4/opengraph-image -o bild.png` und Titel per
  `curl … | grep '<title>'`. Das Mock liefert für `select=rating` die Noten
  der Testkneipen; `k4` hat eine vollständige Adresse (Berlin).
