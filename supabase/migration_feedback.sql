-- ============================================================
-- Migration: Feedback-Formular
-- Im Supabase SQL Editor ausführen
-- ============================================================

create table if not exists feedback (
  id uuid default gen_random_uuid() primary key,
  created_at timestamptz default now(),
  kategorie text not null check (kategorie in ('fehler', 'idee', 'lob')),
  nachricht text not null check (char_length(nachricht) between 1 and 5000),
  -- optional, nur für Rückfragen; landet bewusst NICHT im Git-Branch
  email text check (email is null or char_length(email) <= 320),
  seite text,
  sprache text,
  user_agent text,
  -- gesetzt, wenn der Absender angemeldet war
  user_id uuid references auth.users(id) on delete set null
);

alter table feedback enable row level security;

-- Jeder (auch Gäste) darf Feedback abschicken. Ein angemeldeter Nutzer darf
-- dabei nur seine eigene id eintragen, Gäste gar keine.
create policy "feedback_insert_alle" on feedback
  for insert with check (user_id is null or auth.uid() = user_id);

-- Bewusst KEINE select-Policy: Feedback ist nur im Supabase-Dashboard
-- (bzw. im Git-Branch "feedback") lesbar, nicht für andere Nutzer.
