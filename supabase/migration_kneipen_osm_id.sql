-- ============================================================
-- Migration: OSM-ID für Tappy-Kneipen (01.11.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- Wird eine Kneipe aus einem leeren Glas (OpenStreetMap) angelegt, merken
-- wir uns dessen OSM-ID (z. B. "osm-123" oder "osm-way-456", gleiches
-- Format wie osm_kneipen.osm_id). So bleibt die Verbindung erhalten, auch
-- wenn sich Position oder Name in OSM ändern, und die monatliche
-- Aktualisierung kann Tappy-Kneipen zuordnen.
-- ============================================================

alter table kneipen add column if not exists osm_id text;
create index if not exists kneipen_osm_id_idx on kneipen (osm_id);

-- Bestehende Kneipen nachtragen: Aus OSM angelegte Kneipen haben dessen
-- Koordinaten übernommen - die nächste OSM-Kneipe im Umkreis von etwa
-- 20 m ist deshalb fast immer die richtige.
update kneipen k
set osm_id = (
  select o.osm_id
  from osm_kneipen o
  where abs(o.lat - k.lat) < 0.0002
    and abs(o.lng - k.lng) < 0.0003
  order by (o.lat - k.lat) ^ 2 + (o.lng - k.lng) ^ 2
  limit 1
)
where k.osm_id is null;
