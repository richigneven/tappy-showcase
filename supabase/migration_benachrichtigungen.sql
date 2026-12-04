-- ============================================================
-- Migration: Benachrichtigungen, Schritt 1 (29.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- 1. Einstellungen je Nutzer: Hauptschalter + ein Schalter je Thema.
--    Für "Neue Kneipen" zusätzlich die Ebene (Stadt/Bundesland/Land) und
--    die selbst gewählte Gegend (wird nie automatisch aus dem Standort
--    gespeichert, nur auf Knopfdruck übernommen).
-- 2. Geräte-Anmeldungen für Web-Push (ein Eintrag je Gerät/Browser).
-- Beides privat: nur die eigenen Zeilen lesbar und änderbar.
-- Konto löschen räumt beides über "on delete cascade" mit ab.
-- ============================================================

create table if not exists benachrichtigung_einstellungen (
  user_id uuid primary key references profiles(id) on delete cascade,
  hauptschalter boolean not null default false,
  nach_besuch boolean not null default true,
  neue_kneipen boolean not null default false,
  neue_kneipen_ebene text not null default 'stadt'
    check (neue_kneipen_ebene in ('stadt', 'bundesland', 'land')),
  gebiet_stadt text,
  gebiet_bundesland text,
  gebiet_land text,
  eigene_eintraege boolean not null default true,
  feierabend boolean not null default false,
  neues_bei_tappy boolean not null default false,
  geaendert_am timestamptz not null default now()
);

alter table benachrichtigung_einstellungen enable row level security;

drop policy if exists "benachrichtigung_einstellungen_eigene" on benachrichtigung_einstellungen;
create policy "benachrichtigung_einstellungen_eigene" on benachrichtigung_einstellungen
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists push_abos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  geraet text,
  created_at timestamptz not null default now()
);

alter table push_abos enable row level security;

drop policy if exists "push_abos_eigene" on push_abos;
create policy "push_abos_eigene" on push_abos
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
