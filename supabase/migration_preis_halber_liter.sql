-- ============================================================
-- Migration: Preis für 0,5l gezapftes Bier
-- Im Supabase SQL Editor ausführen
-- ============================================================

-- Ersetzt das ursprüngliche Freitextfeld durch Betrag + Währung getrennt.
-- Kein Problem, falls die alte Spalte nie angelegt wurde (IF EXISTS).
alter table kneipen drop column if exists preis_0_5l_gezapft;

alter table kneipen add column if not exists preis_0_5l_gezapft_betrag double precision;

alter table kneipen add column if not exists preis_0_5l_gezapft_waehrung text
  not null default 'EUR'
  check (preis_0_5l_gezapft_waehrung in ('EUR', 'USD', 'GBP', 'CHF'));
