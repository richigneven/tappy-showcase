-- ============================================================
-- Migration: Land (für Länderpunkte-Statistik im Profil)
-- Im Supabase SQL Editor ausführen
-- ============================================================

alter table kneipen add column if not exists land text;
