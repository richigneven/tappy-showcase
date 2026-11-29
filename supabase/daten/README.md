# OSM-Kneipen: Export, Umwandlung, Import

Die Tabelle `osm_kneipen` (leere Gläser auf der Karte, Vorschläge,
Statistik) wird aus OpenStreetMap-Exporten befüllt. Overpass ist für Tappy
als Live-Quelle gesperrt (HTTP 406), nur **overpass-turbo.eu im Browser**
funktioniert – Richard exportiert dort, Claude wandelt um.

## Stand (01.11.2026)

| Datei | Inhalt | Kneipen |
|---|---|---|
| `osm_kneipen.csv` | Deutschland (mit Bundesland in `gebiet`) | 30.548 |
| `osm_kneipen_at.csv` | Österreich | 3.692 |
| `osm_kneipen_gb_ie.csv` | Großbritannien, Irland | 51.682 |
| `osm_kneipen_sued.csv` | ES, IT, PT, MT, AD, SM | 71.932 |
| `osm_kneipen_west.csv` | FR (inkl. Übersee), BE, NL, CH, LU, MC, LI | 41.033 |
| `osm_kneipen_nord_ost.csv` | GR, DK, FI, SE, NO, CY, IS + CZ, HU, PL, SK, HR, SI | 34.219 |
| `osm_kneipen_suedost.csv` | UA, RO, AL, BG, LT, BY, RS, MD, BA, EE, LV, XK, ME, MK | 14.039 |
| `osm_kneipen_suedamerika.csv` | BR, AR, CO, EC, CL, PE, BO, VE, UY, PY, GY, SR, FK | 26.367 |

Alle importiert, zusammen ca. 273.500. Offen: Nordamerika (Abfrage unten
läuft bei Richard), Russland/Türkei, Asien, Afrika, Ozeanien.

## 1. Export in overpass-turbo (macht Richard)

```
[out:csv(::type,::id,::lat,::lon,name,amenity,"addr:street","addr:housenumber","addr:postcode","addr:city",opening_hours,website,"contact:instagram","name:de","name:en","ISO3166-1";true;";")][timeout:900][maxsize:1073741824];
area["ISO3166-1"~"^(US|CA|MX)$"][admin_level=2]->.laender;
foreach.laender->.land(
  .land out;
  nwr["amenity"~"^(bar|pub|nightclub|biergarten)$"]["name"](area.land);
  out center;
);
```

- Ländercodes in Zeile 2 tauschen. Große Länder (US, BR, FR, GB, ES, DE)
  eher allein oder in kleinen Gruppen.
- Ergebnis: Reiter **Daten** komplett kopieren (Strg+A, Strg+C), als UTF-8
  speichern. NICHT „GeoJSON“ (bei CSV-Abfragen leer) und NICHT „Rohdaten
  direkt von Overpass API“ (406).
- Höchstens 2 Abfragen gleichzeitig (Status: https://overpass-api.de/api/status).

## 2. Prüfen (Claude)

- Erste `area`-Zeile = erwartetes Land? Eine Datei war schon einmal byte-
  gleich mit dem vorherigen Export (alter Inhalt im Reiter „Daten“) –
  `md5sum` gegen frühere Uploads vergleichen.
- Fehlermeldungen können MITTEN im Text stehen:
  `grep -niE "remark|runtime error|timed out|out of memory|rate_limited"`.
- Jedes Land hat eine `area`-Zeile; Kneipenzahlen plausibel; beim letzten
  Land prüfen, ob die Fläche ganz abgedeckt ist (lat/lng-Bereich).

## 3. Umwandeln (Claude)

```
python3 supabase/daten/osm_csv_umwandeln.py ziel.csv export1.txt [export2.txt ...]
python3 supabase/daten/osm_csv_umwandeln.py --gebiet-aus supabase/daten/osm_kneipen.csv osm_kneipen.csv export_de.txt   # Deutschland
```

Der Umwandler repariert ungeschützte Semikolons (Öffnungszeiten, mehrere
Webseiten), glättet Zeilenumbrüche, ergänzt `https://`, entfernt doppelte
IDs und ordnet das Land über die `area`-Zeilen zu. Danach Stichprobe:
Webseiten ohne `http`, Öffnungszeiten mit `http`, doppelte IDs.
Danach die Statistik neu berechnen: `python3 supabase/daten/statistik_welt.py`
(neue Länder dort in `KONTINENT`/`EINWOHNER_MIO` ergänzen), nach einem neuen
Deutschland-Export zusätzlich `python3 supabase/daten/statistik_berechnen.py`.

## 4. Import in Supabase (macht Richard)

- **Neues Land:** Table Editor → `osm_kneipen` → Insert → Import data from CSV.
- **Land aktualisieren** (direkter Import scheitert an doppelten `osm_id`):
  ```sql
  create table osm_kneipen_import (like osm_kneipen including all);
  -- CSV in osm_kneipen_import importieren, dann:
  delete from osm_kneipen where land = 'XX';
  insert into osm_kneipen select * from osm_kneipen_import;
  drop table osm_kneipen_import;
  ```
- Kontrolle: `select land, count(*) from osm_kneipen group by land order by count(*) desc;`
  (Die Anzeige „records (estimated)“ im Table Editor ist nur geschätzt.)
