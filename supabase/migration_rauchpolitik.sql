-- ============================================================
-- Migration: Rauchpolitik
-- Im Supabase SQL Editor ausführen
-- ============================================================

alter table kneipen add column if not exists rauchpolitik text
  not null default 'unbekannt'
  check (rauchpolitik in (
    'erlaubt', 'nur_draussen', 'raucherraum', 'nicht_erlaubt', 'unbekannt'
  ));
