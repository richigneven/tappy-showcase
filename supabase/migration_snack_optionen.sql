-- ============================================================
-- Migration: Snack-Kategorien
-- Im Supabase SQL Editor ausführen
-- ============================================================

alter table kneipen add column if not exists snack_optionen text[]
  not null default '{}'
  check (snack_optionen <@ array[
    'knabberkram', 'fingerfood', 'warme_kueche', 'dessert', 'specials'
  ]::text[]);
