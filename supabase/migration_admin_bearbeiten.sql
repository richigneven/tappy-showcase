-- ============================================================
-- Migration: Admins dürfen jede Kneipe bearbeiten (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Zusätzlich zur Regel "nur wer eingetragen hat" (kneipen_update_own).
-- Mehrere Regeln gelten als "oder". Der Eintragende (erstellt_von)
-- bleibt beim Bearbeiten erhalten. Setzt migration_verwaltung.sql voraus.
-- ============================================================

drop policy if exists "kneipen_update_admin" on kneipen;
create policy "kneipen_update_admin" on kneipen
  for update using (ist_admin()) with check (ist_admin());

notify pgrst, 'reload schema';
