-- ============================================================
-- Migration: Geschmacksprofil (31.10.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- Grundlage für persönliche Kneipen-Vorschläge (siehe IDEEN.md):
-- 5 Regler mit Werten 1-5 und Muss-Kriterien. NULL = noch nicht
-- eingerichtet (z. B. bei Registrierung übersprungen).
-- Lesen/Ändern regeln die bestehenden Policies von profiles (eigenes
-- Profil immer, fremde nur wenn öffentlich).
-- ============================================================

alter table profiles add column if not exists geschmack_getraenk smallint
  check (geschmack_getraenk between 1 and 5);         -- 1 Bier ... 5 Cocktail & Wein
alter table profiles add column if not exists geschmack_budget smallint
  check (geschmack_budget between 1 and 5);           -- 1 günstig ... 5 gehoben
alter table profiles add column if not exists geschmack_stimmung smallint
  check (geschmack_stimmung between 1 and 5);         -- 1 gemütlich ... 5 Party
alter table profiles add column if not exists geschmack_beschaeftigung smallint
  check (geschmack_beschaeftigung between 1 and 5);   -- 1 quatschen ... 5 was erleben
alter table profiles add column if not exists geschmack_szene smallint
  check (geschmack_szene between 1 and 5);            -- 1 Tradition ... 5 Szene

-- Muss-Kriterien: rauchfrei, draussen, barrierearm, essen, kartenzahlung
alter table profiles add column if not exists geschmack_muss text[] not null default '{}';
