-- ============================================================
-- Eigene Kopie der OSM-Kneipen (31.10.2026)
--
-- Damit "Kneipen hier laden" nicht mehr von den Overpass-Servern abhängt:
-- Positionen, Name, Typ und Adresse kommen aus dieser Tabelle. Nur
-- Öffnungszeiten, Webseite & Co. werden beim Antippen eines Glases weiter
-- bei Overpass nachgeladen. Gegenden, die hier fehlen (Ausland, noch nicht
-- importierte Bundesländer), fragt die App weiter bei Overpass ab.
--
-- Reihenfolge:
--   1. Diese Datei im Supabase SQL Editor ausführen.
--   2. Table Editor -> Tabelle "osm_kneipen" -> "Insert" -> "Import data
--      from CSV" -> Datei supabase/daten/osm_kneipen.csv hochladen.
--
-- Daten © OpenStreetMap-Mitwirkende, Lizenz ODbL.
-- ============================================================

create table if not exists osm_kneipen (
  -- gleiches Format wie in der App: "osm-123" (Punkt), "osm-way-123",
  -- "osm-relation-123"
  osm_id text primary key,
  name text not null,
  -- pub | bar | biergarten | club (passend zum Typ Kneipentyp)
  kneipentyp text not null,
  adresse text,
  -- Bundesland / Landkreis laut Export, hilft beim späteren Aktualisieren
  gebiet text,
  lat double precision not null,
  lng double precision not null,
  importiert_am timestamptz default now()
);

-- Abfragen laufen immer über einen Kartenausschnitt (lat/lng-Bereich)
create index if not exists osm_kneipen_lat_lng_idx on osm_kneipen (lat, lng);

alter table osm_kneipen enable row level security;

-- Öffentlich lesbar, ändern nur über das Dashboard bzw. den Import
drop policy if exists "osm_kneipen_select_all" on osm_kneipen;
create policy "osm_kneipen_select_all" on osm_kneipen
  for select using (true);
