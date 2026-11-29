-- ============================================================
-- Migration: Messung der Vorschläge (02.11.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- Speichert, welche Vorschläge angemeldeten Nutzern gezeigt wurden (auch
-- ohne Daumen). Zusammen mit vorschlag_feedback und checkins ergibt das
-- Trefferquote und "danach wirklich hingegangen" - Auswertung in
-- supabase/auswertung_vorschlaege.sql. version = Stand der Vorschlags-Logik
-- (VORSCHLAG_VERSION in lib/vorschlaege.ts), für Vergleiche alt/neu.
-- ============================================================

create table if not exists vorschlag_anzeigen (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  kneipe_id uuid references kneipen(id) on delete cascade,
  osm_id text,
  punkte real,
  version text not null default 'v1',
  created_at timestamptz not null default now(),
  check (kneipe_id is not null or osm_id is not null)
);

create index if not exists vorschlag_anzeigen_user_idx
  on vorschlag_anzeigen (user_id, created_at desc);

alter table vorschlag_anzeigen enable row level security;

drop policy if exists "vorschlag_anzeigen_insert_own" on vorschlag_anzeigen;
create policy "vorschlag_anzeigen_insert_own" on vorschlag_anzeigen
  for insert with check (auth.uid() = user_id);
drop policy if exists "vorschlag_anzeigen_select_own" on vorschlag_anzeigen;
create policy "vorschlag_anzeigen_select_own" on vorschlag_anzeigen
  for select using (auth.uid() = user_id);
