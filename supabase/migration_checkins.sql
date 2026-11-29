-- ============================================================
-- Migration: Check-ins in Kneipen (02.11.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- "Bin hier" in einer Tappy-Kneipe (kneipe_id) oder an einem leeren Glas
-- (osm_id). Optional die Stimmung vor Ort. Check-ins sind privat: jeder
-- sieht nur seine eigenen, andere nur die Gesamtzahl über checkin_anzahl().
-- Der Standort des Nutzers wird NICHT gespeichert (nur in der App geprüft).
-- ============================================================

create table if not exists checkins (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  kneipe_id uuid references kneipen(id) on delete cascade,
  osm_id text,
  stimmung text check (stimmung in ('ruhig', 'gemuetlich', 'voll')),
  created_at timestamptz not null default now(),
  check (kneipe_id is not null or osm_id is not null)
);

create index if not exists checkins_kneipe_idx on checkins (kneipe_id);
create index if not exists checkins_osm_idx on checkins (osm_id);
create index if not exists checkins_user_idx on checkins (user_id, created_at desc);

alter table checkins enable row level security;

drop policy if exists "checkins_select_own" on checkins;
create policy "checkins_select_own" on checkins
  for select using (auth.uid() = user_id);
drop policy if exists "checkins_insert_own" on checkins;
create policy "checkins_insert_own" on checkins
  for insert with check (auth.uid() = user_id);
drop policy if exists "checkins_update_own" on checkins;
create policy "checkins_update_own" on checkins
  for update using (auth.uid() = user_id);
drop policy if exists "checkins_delete_own" on checkins;
create policy "checkins_delete_own" on checkins
  for delete using (auth.uid() = user_id);

-- Höchstens ein Check-in pro Kneipe innerhalb von 12 Stunden
create or replace function checkin_pruefen() returns trigger
language plpgsql as $$
begin
  if exists (
    select 1 from checkins c
    where c.user_id = new.user_id
      and c.created_at > now() - interval '12 hours'
      and (
        (new.kneipe_id is not null and c.kneipe_id = new.kneipe_id)
        or (new.osm_id is not null and c.osm_id = new.osm_id)
      )
  ) then
    raise exception 'checkin_zu_frueh';
  end if;
  return new;
end;
$$;

drop trigger if exists checkin_pruefen on checkins;
create trigger checkin_pruefen before insert on checkins
  for each row execute function checkin_pruefen();

-- Gesamtzahl der Check-ins einer Kneipe für alle sichtbar (ohne Details).
-- Bei einer aus OSM angelegten Kneipe zählen auch die Check-ins am früheren
-- leeren Glas (gleiche osm_id) mit.
create or replace function checkin_anzahl(p_kneipe_id uuid default null, p_osm_id text default null)
returns bigint
language sql stable security definer set search_path = public as $$
  select count(*) from checkins
  where (p_kneipe_id is not null and kneipe_id = p_kneipe_id)
     or (p_osm_id is not null and osm_id = p_osm_id);
$$;

grant execute on function checkin_anzahl(uuid, text) to anon, authenticated;
