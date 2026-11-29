-- ============================================================
-- Migration: Kneipen per Name suchen (Lupe auf der Karte, 03.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Ein Trigramm-Index macht die Suche "Name enthält ..." in den ca.
-- 273.500 OSM-Kneipen schnell. Die Funktion liefert die Treffer, die dem
-- aktuellen Kartenmittelpunkt am nächsten liegen.
-- ============================================================

create extension if not exists pg_trgm;

create index if not exists osm_kneipen_name_trgm_idx
  on osm_kneipen using gin (name gin_trgm_ops);

create or replace function kneipen_namenssuche(
  suchtext text,
  lat0 double precision,
  lng0 double precision,
  anzahl int default 8
)
returns table (
  osm_id text,
  name text,
  adresse text,
  gebiet text,
  land text,
  lat double precision,
  lng double precision
)
language sql
stable
as $$
  select o.osm_id, o.name, o.adresse, o.gebiet, o.land, o.lat, o.lng
  from osm_kneipen o
  -- % und _ im Suchtext als normale Zeichen behandeln
  where o.name ilike '%' || replace(replace(replace(trim(suchtext), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    and length(trim(suchtext)) >= 3
  -- grobe Entfernung zum Kartenmittelpunkt (Längengrade schrumpfen nach Norden)
  order by power(o.lat - lat0, 2) + power((o.lng - lng0) * cos(radians(lat0)), 2)
  limit least(greatest(anzahl, 1), 20);
$$;

grant execute on function kneipen_namenssuche(text, double precision, double precision, int)
  to anon, authenticated;

notify pgrst, 'reload schema';
