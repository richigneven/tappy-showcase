-- ============================================================
-- Migration: Gründe zu "Eher nicht" (31.10.2026)
-- Im Supabase SQL Editor ausführen (Projekt > SQL Editor > New query)
--
-- Beim Daumen runter kann der Nutzer angeben, was nicht gepasst hat
-- (getraenk, budget, stimmung, beschaeftigung, szene, entfernung). Dann
-- lernt der Vorschlag nur auf diesen Achsen. Leer = kein Grund angegeben.
-- ============================================================

alter table vorschlag_feedback add column if not exists gruende text[] not null default '{}';
