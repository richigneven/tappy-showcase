# Arbeitsanleitung für Claude

> **Hinweis zum Schaufenster:** Dies ist eine bereinigte Fassung der
> Arbeitsanleitung, mit der Tappy entwickelt wird. Das Original liegt im
> privaten Arbeitsrepo und enthält zusätzlich Projektinterna (Stand der
> Datenbank, offene Punkte, Zugangsdetails). Aufbau, Regeln und gelernte
> Fallstricke sind hier unverändert.

Tappy: Kneipen finden, eintragen, bewerten. Next.js 14 (App Router), Supabase,
Leaflet, Tailwind, Hosting auf Vercel. Der Nutzer heißt Richard, schreibt
Deutsch und testet meist am Handy.

## Arbeitsweise

- **Rollen:** Richard entscheidet, was gebaut wird, prüft und gibt frei.
  Claude schreibt den Code, testet ihn und schlägt Lösungen vor. Größere
  Aufgaben in kleine, einzeln testbare Schritte teilen und vorher kurz
  abstimmen.
- **Ablauf:** Gearbeitet wird auf dem Branch `dev`. Jeder Push dort erzeugt
  bei Vercel eine Vorschau, die Richard am Handy prüft. **Live (`main`) erst,
  wenn Richard „kann live“ sagt** – dann `dev` nach `main` mergen.
- **Vor jedem Push** selbst `next build` laufen lassen (nicht nur `tsc`) und
  Änderungen im Browser prüfen: nachgebautes Supabase + Playwright, siehe
  `docs/testen/README.md`.
- **Linting und Tests:** `npm run lint` und `npm test` (Vitest, reine Logik
  aus `lib/`); neue Logik gleich mit einem kleinen Test absichern. GitHub
  Actions prüft bei jedem Push Linting, Tests und Build.
- **Datenbank-Änderungen** liegen als `supabase/migration_*.sql` vor und
  werden nicht automatisch ausgeführt. Richard bekommt sie als SQL-Block zum
  Einfügen im Supabase SQL Editor (nicht nur den Dateinamen).
- **Commits** mit beschreibender deutscher Nachricht; Commits von Claude sind
  als solche gekennzeichnet.

## Konventionen im Code

- **So einfach wie möglich.** Code möglichst leicht verständlich schreiben,
  nicht unnötig komplex: die einfachste Lösung, die das Problem löst; keine
  Abstraktionen, Hilfsfunktionen oder Optionen „für später“; vorhandene
  Bausteine wiederverwenden statt neue Sonderwege; lieber ein paar Zeilen
  mehr, die man sofort versteht, als kurze Tricks. Vor dem Commit kurz
  fragen: „Geht es auch leichter?“
- **Sprache:** Bezeichner, Kommentare und Commit-Nachrichten auf Deutsch,
  passend zum bestehenden Code (`kneipen`, `bewertungen`, `gefuellt`).
- **Kein Text direkt im JSX.** Alle sichtbaren Texte laufen über das
  Wörterbuch in `lib/i18n/translations.ts` (`dict.bereich.schluessel`). Jeder
  neue Schlüssel muss in DE *und* EN ergänzt werden, sonst bricht der Build.
- **Ton der Texte:** Du-Form, Kneipen-/Tresen-Jargon („Nächste Runde“,
  „noch trocken“ / „schon gezapft“).
- **Typen** zentral in `lib/types.ts`.
- **Client vs. Server:** Interaktive Komponenten brauchen `"use client"`.
  Leaflet läuft ausschließlich clientseitig (`components/MapLoader.tsx` mit
  `ssr: false`).
- **Seitentitel** über `seitenMetadaten()` (`lib/seo.ts`) – immer in
  `export function generateMetadata()`, nie als `export const metadata`
  (liest beim Bauen das Sprach-Cookie und bricht den Build ab).

## Projektüberblick

- `app/page.tsx` + `components/KartenAnsicht.tsx`, `MapView.tsx`: Karte.
  Eingetragene Kneipen = volle Gläser, OSM-Kneipen = leere Gläser
  (`components/OsmBarsLayer.tsx`, Daten über `app/api/osm-bars/` aus der
  Tabelle `osm_kneipen`). Unter Zoom 14 höchstens 600 Treffer, sonst Hinweis
  „zoom ein Stück rein“.
- Kartensuche (`KneipenFilterleiste.tsx`): Tappy-Kneipen im Browser,
  OSM-Kneipen über die Datenbank-Funktion `kneipen_namenssuche`
  (Trigramm-Index, ohne Akzente/Umlaute), sortiert nach Nähe.
- Eigener Standort (`EigenerStandort.tsx`), langer Druck legt eine Kneipe an
  (`LangerDruckNeueKneipe.tsx`), Einführung für neue Nutzer
  (`Einfuehrung.tsx`).
- Kneipe anlegen/bearbeiten: `components/KneipeForm.tsx`; Detailseite mit
  Bewertungen, Fotos, Check-ins: `app/kneipen/[id]/`. Mehrere Kneipentypen:
  `kneipentyp` = Haupttyp, weitere in `weitere_kneipentypen`
  (`lib/kneipentypen.ts`).
- Persönliche Vorschläge: Geschmacksprofil (`lib/geschmack.ts`), Einordnung
  der Kneipen (`lib/klassifizierung.ts`), Auswahl und Lernen aus Rückmeldungen
  (`lib/vorschlaege.ts`, `components/VorschlagFinder.tsx`).
- Moderation: Melden (`MeldenKnopf.tsx`, `/api/meldung`), Blockieren,
  Verwaltungsseite `/verwaltung` (nur Admins), Konto löschen
  (`KontoLoeschen.tsx`, Datenbank-Funktion `konto_loeschen`).
- Statistik `/statistik` (vorberechnet von `supabase/daten/statistik_welt.py`
  → `lib/statistik/*.json`).
- PWA: `app/manifest.ts`, Service Worker `public/sw.js` (bei Änderungen
  `VERSION` hochzählen), Startbildschirm `components/StartBildschirm.tsx`.

## Datenbank

- Grundschema `supabase/schema.sql`, Erweiterungen in `supabase/migration_*.sql`.
- **Zugriffsregeln in Postgres (Row Level Security):** Update-Regeln prüfen
  vorher *und* nachher (`using` + `with check`). Andere dürfen in `profiles`
  nur öffentliche Spalten lesen (Spaltenrechte); das eigene Profil immer über
  `supabase.rpc("eigenes_profil")` laden. Neue Tabellen mit Bezug auf Nutzer
  brauchen `on delete cascade`/`set null`, sonst scheitert „Konto löschen“.
- **OSM-Kneipen** kommen aus Exporten über overpass-turbo, werden mit
  `supabase/daten/osm_csv_umwandeln.py` in Import-Dateien umgewandelt und im
  Table Editor importiert (Ablauf: `supabase/daten/README.md`). Danach die
  Statistik neu berechnen und die JSON-Dateien mitcommitten.

## Gelernte Fallstricke (nicht erneut hineinlaufen)

- **Overpass als Live-Quelle ist unzuverlässig:** Server unterschiedlich
  schnell (0,2 s bis über 40 s), teils Totalausfall, Anfragen von Vercel
  wurden mit HTTP 406 abgelehnt. Deshalb eigene Kopie der Daten. Die Sperren
  nicht umgehen.
- **Bei mehreren Servern nicht „wer zuerst antwortet, gewinnt“, wenn das
  Ergebnis eine Liste ist:** Ein Server kann mit HTTP 200 und leerer Liste
  antworten und fälschlich gegen einen langsameren mit echten Treffern
  gewinnen.
- **Leaflet-Popups und Neuzeichnen:** Jedes Neuzeichnen eines offenen Popups
  verschiebt die Karte (autoPan) → neue Kartengrenzen → Neuzeichnen
  (Endlosschleife). Daher `memo` für Kartenebenen mit Popups und autoPan nur
  beim Öffnen (`PopupVerhalten` in `MapView.tsx`).
- **Next.js-Datencache:** In Route-Handlern `fetch` zu Supabase mit
  `cache: "no-store"`, sonst bleibt eine alte (z. B. leere) Antwort hängen.
- **Mehrdeutige Verknüpfungen in Supabase-Abfragen:** Gibt es zwischen zwei
  Tabellen mehr als einen Fremdschlüssel, muss ein eingebettetes
  `profiles(...)` die Spalte nennen (`profiles!erstellt_von(...)`), sonst
  Fehler PGRST201 und leere Daten.
- **Leaflets eigene Link-Farbe** (`.leaflet-container a`) ist stärker als
  Tailwind-Klassen – Links in Kartenfenstern über `globals.css` färben.
- **Kontrollelemente unten rechts** verdeckt die aufgeklappte Kneipenliste –
  neue Knöpfe oben rechts platzieren.
- **Die Ladezeit der Karte** liegt an den Kartenbildern, nicht an den eigenen
  Daten.
- **`@vercel/analytics` ab Version 1.4** bringt optionale Peer-Abhängigkeiten
  (Svelte, Vue, Vite 8 …) mit, an denen `npm install` neben Vitest/Vite 5
  scheitert (ERESOLVE). Deshalb auf `~1.3.2` festgelegt.
- **Flaggen aus Ländernamen** (`lib/flaggen.ts`): `Intl.DisplayNames` kennt
  auch veraltete Codes (DD = DDR, SU …) – ohne Ausschlussliste bekäme
  „Deutschland“ die DDR-Flagge.
