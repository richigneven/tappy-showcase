-- ============================================================
-- Migration: Mehrere Kneipentypen je Kneipe (03.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- kneipentyp bleibt der Haupttyp (Glas auf der Karte, Statistik).
-- Zusätzlich gewählte Typen stehen in weitere_kneipentypen.
-- ============================================================

alter table kneipen
  add column if not exists weitere_kneipentypen text[] not null default '{}';

alter table kneipen drop constraint if exists kneipen_weitere_kneipentypen_check;
alter table kneipen add constraint kneipen_weitere_kneipentypen_check
  check (weitere_kneipentypen <@ array[
    'pub', 'bar', 'cocktailbar', 'sportsbar', 'biergarten',
    'club', 'brauereigaststaette', 'weinbar', 'rooftop_bar',
    'shisha_lounge', 'alkoholfreie_bar'
  ]::text[]);

-- Damit die API die neue Spalte sofort kennt
notify pgrst, 'reload schema';
