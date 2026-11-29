-- ============================================================
-- Migration: Namenssuche ohne Rücksicht auf Akzente/Umlaute (03.11.2026)
-- Im Supabase SQL Editor ausführen (nach migration_kneipen_namenssuche.sql)
--
-- "Cafe" findet "Café", "Brau" findet "Bräu", "Strasse" findet "Straße".
-- unaccent() selbst darf nicht in einen Index, daher die feste Hülle
-- tappy_suchform(). Der Index ersetzt den bisherigen Namens-Index.
-- ============================================================

create extension if not exists unaccent;

create or replace function tappy_suchform(t text)
returns text
language sql
immutable
strict
parallel safe
set search_path = public, extensions
as $$
  select lower(unaccent('unaccent'::regdictionary, t))
$$;

create index if not exists osm_kneipen_suchform_trgm_idx
  on osm_kneipen using gin (tappy_suchform(name) gin_trgm_ops);

drop index if exists osm_kneipen_name_trgm_idx;

create or replace function kneipen_namenssuche(
  suchtext text,
  lat0 double precision,
  lng0 double precision,
  anzahl int default 8
)
returns table (
  osm_id text, name text, adresse text, gebiet text, land text,
  lat double precision, lng double precision
)
language sql
stable
as $$
  select o.osm_id, o.name, o.adresse, o.gebiet, o.land, o.lat, o.lng
  from osm_kneipen o
  -- % und _ im Suchtext als normale Zeichen behandeln
  where tappy_suchform(o.name) like '%' || replace(replace(replace(tappy_suchform(trim(suchtext)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    and length(trim(suchtext)) >= 3
  -- grobe Entfernung zum Kartenmittelpunkt (Längengrade schrumpfen nach Norden)
  order by power(o.lat - lat0, 2) + power((o.lng - lng0) * cos(radians(lat0)), 2)
  limit least(greatest(anzahl, 1), 20);
$$;

grant execute on function kneipen_namenssuche(text, double precision, double precision, int)
  to anon, authenticated;

notify pgrst, 'reload schema';
