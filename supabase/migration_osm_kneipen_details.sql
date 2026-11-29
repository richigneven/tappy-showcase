-- ============================================================
-- Migration: Details und Ausland für osm_kneipen (01.11.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- overpass-api.de lehnt Tappy inzwischen ab (HTTP 406). Damit das Fenster
-- der leeren Gläser und das Ausland ohne Overpass auskommen, speichern wir
-- Öffnungszeiten, Webseite, Instagram und übersetzte Namen mit, dazu den
-- Ländercode. Bestehende Einträge sind alle aus Deutschland.
-- Export und Umwandlung: siehe supabase/daten/osm_csv_umwandeln.py
-- ============================================================

alter table osm_kneipen add column if not exists land text not null default 'DE';
-- Öffnungszeiten im OSM-Format, z. B. "Mo-Th 17:00-01:00; Fr-Sa 17:00-03:00"
alter table osm_kneipen add column if not exists oeffnungszeiten text;
alter table osm_kneipen add column if not exists webseite text;
alter table osm_kneipen add column if not exists instagram text;
alter table osm_kneipen add column if not exists name_de text;
alter table osm_kneipen add column if not exists name_en text;
