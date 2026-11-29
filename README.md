# Tappy 🍺

[![Prüfen](https://github.com/richigneven/tappy-showcase/actions/workflows/pruefen.yml/badge.svg)](https://github.com/richigneven/tappy-showcase/actions/workflows/pruefen.yml)

**Kneipen finden, eintragen und bewerten – von Gästen für Gäste.**
Tappy will dir helfen, den passenden Zapfhahn zu finden: die Eckkneipe um die
Ecke, den Biergarten für den Sommerabend oder die Bar, die zu deinem Geschmack
passt.

🔗 **Live:** https://tappy-eta.vercel.app – am Handy als App installierbar (PWA)

> *English summary:* Tappy is a mobile-first web app (installable PWA) for
> finding, adding and rating pubs and bars. It combines community ratings with
> ~360,000 bars from OpenStreetMap in 98 countries, suggests places that match
> your personal taste, and is built with Next.js, Supabase and Leaflet. It was
> developed by one person directing an AI coding agent (Claude Code) – see
> [“So ist Tappy entstanden”](#so-ist-tappy-entstanden--arbeiten-mit-ki).

> 📸 *Schaufenster-Stand vom 29.11.2026 (Live-Version c95f499). Entwickelt wird in einem privaten Repo.*

---

## Was Tappy kann

**Karte**
- Volle Gläser = Kneipen, die bei Tappy eingetragen und bewertet sind;
  leere Gläser = rund **360.000 Kneipen, Bars, Biergärten und Clubs aus
  OpenStreetMap** in 98 Ländern, die noch niemand eingetragen hat.
- Suche nach Kneipennamen (auch ohne Akzente/Umlaute) und Orten, Filter nach
  Öffnungszeiten, Kneipentyp und Ausstattung.
- Eigener Standort, langer Druck auf die Karte legt an dieser Stelle eine
  Kneipe an, ein leeres Glas wird mit einem Tipp zur Tappy-Kneipe.

**Eintragen & Bewerten**
- Kneipen mit Typ(en), Preisklasse, Bierpreis, Öffnungszeiten, Rauchregeln,
  Getränken, Snacks und Unterhaltung (Dart, Kicker, Live-Musik …).
- Bewertungen mit Krügen (1–5), Stärken/Schwächen und Fotos; Check-in
  „Bin hier 🍺“.

**Persönliche Vorschläge („Was passt zu mir?“)**
- Geschmacksprofil mit fünf Reglern (z. B. Bier ↔ Cocktail, gemütlich ↔ Party)
  und Muss-Kriterien (rauchfrei, draußen sitzen …).
- Jede Kneipe wird automatisch auf denselben Achsen eingeordnet; Daumen hoch/
  runter, Check-ins und Bewertungen verbessern die Vorschläge.
- „Heute mal anders?“: abweichender Geschmack nur für diese Runde.

**Gemeinschaft & Moderation**
- Öffentliche oder private Profile, Stammkneipe, Statistik der eigenen Einträge.
- Inhalte melden, Gäste blockieren, Verwaltungsseite für Meldungen; ab drei
  Meldungen werden Inhalte vorläufig ausgeblendet.
- Konto selbst löschen (Bewertungen wahlweise behalten oder mitlöschen).

**Drumherum**
- Statistikseite: Kneipen weltweit nach Kontinent, Land und US-Bundesstaat –
  Hotspots, häufigste Namen, nördlichste Kneipe usw.
- Deutsch und Englisch, Einführung für neue Gäste, Feedback-Formular,
  Vorschaubilder beim Teilen von Links.

## Technik

| Bereich | Eingesetzt |
|---|---|
| Frontend & Server | **Next.js 14** (App Router, Server Components, Route Handlers), TypeScript, Tailwind CSS |
| Karte | **Leaflet** / react-leaflet, OpenStreetMap-Kacheln, Nominatim für Adressen |
| Datenbank & Login | **Supabase**: Postgres mit Row Level Security, Auth, Storage, Datenbank-Funktionen (RPC), Trigger, Trigramm-Index für die Namenssuche |
| Hosting | **Vercel** (Live aus `main`, Vorschau-Umgebung je Push auf `dev`) |
| App | PWA mit Manifest, Service Worker und Offline-Seite |
| Daten | Python-Skripte für Import und Statistik der OpenStreetMap-Daten |
| E-Mail | Resend (SMTP) für Bestätigungs- und Passwort-Mails |
| Qualität | ESLint, Tests mit Vitest (`tests/`), GitHub Actions prüft Linting, Tests und Build bei jedem Push |

## Architektur

```
 Browser / installierte App (PWA)
   │  Next.js-Seiten (Server Components) + interaktive Teile (Client Components)
   │  Leaflet-Karte nur im Browser
   ▼
 Vercel ── Next.js Route Handlers ─────────────┐
   │        /api/osm-bars   (leere Gläser, zwischengespeichert)
   │        /api/feedback, /api/meldung
   ▼                                           ▼
 Supabase                                   GitHub (Branch „feedback“:
   ├─ Postgres: kneipen, bewertungen,        Feedback & Meldungen als
   │  profiles, checkins, osm_kneipen …      Markdown, damit sie sich
   │  Zugriffsregeln per Row Level Security  einfach auswerten lassen)
   │  und Spaltenrechte
   ├─ Auth (E-Mail-Login über Resend)
   └─ Storage (Profilbilder, Kneipenfotos)

 OpenStreetMap ──(Export über overpass-turbo)──► supabase/daten/*.py
   Umwandlung, Bereinigung, Import-Dateien, Weltstatistik → lib/statistik/*.json
```

**Ein paar Entscheidungen und warum**
- **Eigene Kopie der OSM-Kneipen statt Live-Abfrage:** Die öffentlichen
  Overpass-Server waren zu langsam und lehnten Anfragen von Vercel ab. Die
  Kneipen liegen daher in einer eigenen Tabelle; die Statistik wird beim
  Import vorberechnet.
- **Sicherheit in der Datenbank statt nur in der App:** Wer was lesen und
  ändern darf, regeln Policies und Spaltenrechte in Postgres. Private Angaben
  (Geschmack, Altersbestätigung) sind für andere gar nicht abfragbar.
- **Vorschläge ohne Machine-Learning-Dienst:** Die Einordnung der Kneipen und
  das Lernen aus Rückmeldungen sind nachvollziehbare Regeln in TypeScript
  (`lib/klassifizierung.ts`, `lib/vorschlaege.ts`).
- **Deutsche Bezeichner im Code** (`kneipen`, `bewertungen`, `gefuellt`):
  bewusst, damit Fachbegriffe, Datenbank und Oberfläche dieselbe Sprache
  sprechen.

## So ist Tappy entstanden – Arbeiten mit KI

Tappy ist ein Ein-Personen-Projekt von **Richard Neetzow**, gebaut im
Zusammenspiel mit dem
KI-Programmierwerkzeug **Claude Code** (Anthropic):

- **Ich (Richard Neetzow)** verantworte Idee, Produktentscheidungen, Texte und Tests:
  Was wird gebaut, wie soll es sich anfühlen, ist es gut genug für live?
- **Claude Code** schreibt den Code, testet ihn in einer eigenen Umgebung
  (Build, Browser-Tests mit nachgebautem Backend) und schlägt Lösungen vor.

Damit das verlässlich funktioniert, gibt es feste Spielregeln im Repo:

- **[`CLAUDE.md`](./CLAUDE.md)** – die Arbeitsanleitung für die KI: Aufbau
  des Projekts, Konventionen (z. B. „so einfach wie möglich“, alle Texte über
  das Wörterbuch in DE und EN), Ablauf (Arbeit auf `dev`, live erst nach
  meiner Freigabe) und eine Liste **gelernter Fallstricke**, damit derselbe
  Fehler nicht zweimal passiert.
- **`IDEEN.md`** (im privaten Arbeitsrepo) – das Backlog: Ideen, offene Punkte und
  Entscheidungen, nach Dringlichkeit sortiert.
- **Ablauf je Änderung:** Idee besprechen → kleine, einzeln testbare Schritte →
  Vorschau auf Vercel am Handy prüfen → Freigabe „kann live“.
- **Nachvollziehbar:** Jede Änderung ist ein beschreibender Commit; Commits
  der KI sind als solche gekennzeichnet.

## Projektstruktur

```
app/                     Seiten und API-Routen (Next.js App Router)
  page.tsx               Startseite mit Karte
  kneipen/neu, [id]      Kneipe anlegen, Detailseite mit Bewertungen
  suche/                 „Was passt zu mir?“ (Vorschläge)
  statistik/             Statistik weltweit / je Land
  profil/, nutzer/[id]   eigenes und fremde Profile
  verwaltung/            Moderation (nur Admins)
  api/                   osm-bars, feedback, meldung …
components/              UI-Bausteine (Karte, Formulare, Statistik …)
lib/                     Logik: Vorschläge, Einordnung, Öffnungszeiten,
                         Suche, Supabase-Clients, Wörterbuch (i18n)
supabase/                Schema, Migrationen, Auswertungs-SQL
supabase/daten/          OSM-Import-Dateien und Python-Skripte
public/                  Icons, Service Worker, Offline-Seite
docs/testen/             Browser-Tests mit nachgebautem Supabase
```

## Selbst aufsetzen

1. **Supabase-Projekt** anlegen und im SQL Editor zuerst
   `supabase/schema.sql`, danach die `supabase/migration_*.sql` in dieser
   Reihenfolge ausführen:
   `profil` → `kneipe_erweiterung` → `kneipentyp_pflicht` →
   `bewertung_aspekte` → `kneipen_fotos` → `snack_optionen` →
   `rauchpolitik` → `preis_halber_liter` → `land` → `feedback` →
   `osm_kneipen` → `geschmack` → `vorschlaege` → `vorschlag_gruende` →
   `osm_kneipen_details` → `kneipen_osm_id` → `checkins` →
   `vorschlag_anzeigen` → `weitere_kneipentypen` → `kneipen_namenssuche` →
   `suche_ohne_akzente` → `anderer_trinkspot` → `konto_loeschen` →
   `meldungen` → `blockieren` → `verwaltung` → `admin_bearbeiten` →
   `ab18` → `profil_privat`.
   Die Storage-Buckets für Profilbilder und Kneipenfotos sind in den
   jeweiligen Migrationen beschrieben.
2. **Umgebungsvariablen:** `.env.local.example` nach `.env.local` kopieren
   und die Supabase-Werte eintragen.
3. **Starten:** `npm install` und `npm run dev` → http://localhost:3000
   Prüfen: `npm run lint` und `npm test`.
4. **Kneipendaten (optional):** Import-Dateien (im Schaufenster nicht enthalten, Erzeugung siehe
   `supabase/daten/README.md`) im
   Supabase Table Editor in die Tabelle `osm_kneipen` importieren; Ablauf in
   [`supabase/daten/README.md`](./supabase/daten/README.md).
5. **Hosting:** Repo bei Vercel verbinden, dieselben Variablen eintragen,
   `main` als Production-Branch; in Supabase unter Authentication die
   Redirect-URLs (`…/auth/callback`) der Vercel-Domains ergänzen.

## Daten & Lizenzen

- Kneipendaten: © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright),
  Lizenz ODbL. Kartenkacheln: OpenStreetMap.
- Grenzen der US-Bundesstaaten: npm-Paket `us-atlas` (Daten US Census Bureau).
- Der Code von Tappy selbst steht derzeit unter keiner offenen Lizenz
  (alle Rechte vorbehalten).
