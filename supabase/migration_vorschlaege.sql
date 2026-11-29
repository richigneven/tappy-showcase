-- ============================================================
-- Migration: Stammkneipe und Rückmeldungen zu Vorschlägen (31.10.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- Schritte 2 und 5 der persönlichen Kneipen-Vorschläge (siehe IDEEN.md).
-- ============================================================

-- 1. Stammkneipe im Profil (eine eingetragene Tappy-Kneipe). Wird die
--    Kneipe gelöscht, ist die Stammkneipe einfach wieder leer.
alter table profiles add column if not exists stammkneipe_id uuid
  references kneipen(id) on delete set null;

-- 2. Daumen hoch/runter zu einem Vorschlag. Gilt entweder für eine
--    Tappy-Kneipe (kneipe_id) oder eine OSM-Kneipe (osm_id).
--    "achsen" speichert die Einordnung der Kneipe zum Zeitpunkt der
--    Rückmeldung (Getränk, Budget, ... je 1-5), damit die Vorschläge
--    daraus lernen können, ohne die Kneipe erneut laden zu müssen.
create table if not exists vorschlag_feedback (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  kneipe_id uuid references kneipen(id) on delete cascade,
  osm_id text,
  gefallen boolean not null,
  achsen jsonb not null default '{}',
  created_at timestamptz default now(),
  check (kneipe_id is not null or osm_id is not null)
);

create index if not exists vorschlag_feedback_user_idx
  on vorschlag_feedback (user_id, created_at desc);

alter table vorschlag_feedback enable row level security;

-- Jeder sieht und schreibt nur seine eigenen Rückmeldungen
drop policy if exists "vorschlag_feedback_select_own" on vorschlag_feedback;
create policy "vorschlag_feedback_select_own" on vorschlag_feedback
  for select using (auth.uid() = user_id);

drop policy if exists "vorschlag_feedback_insert_own" on vorschlag_feedback;
create policy "vorschlag_feedback_insert_own" on vorschlag_feedback
  for insert with check (auth.uid() = user_id);

drop policy if exists "vorschlag_feedback_delete_own" on vorschlag_feedback;
create policy "vorschlag_feedback_delete_own" on vorschlag_feedback
  for delete using (auth.uid() = user_id);
