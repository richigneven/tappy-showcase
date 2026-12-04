-- ============================================================
-- Migration: Benachrichtigungen, Schritt 2 – Versand-Protokoll (29.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Hält fest, was wann an wen verschickt wurde: damit nichts doppelt kommt
-- (z. B. „Wie war's?“ nur einmal je Kneipe) und die Grenze „höchstens eine
-- Benachrichtigung pro Tag“ greift. Nur der Versand (Server mit
-- Service-Schlüssel) liest und schreibt hier – für Nutzer gibt es keine
-- Zugriffsregel, also auch keinen Zugriff.
-- ============================================================

create table if not exists benachrichtigungen_gesendet (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  thema text not null,
  -- worauf sich die Nachricht bezieht, z. B. die Kneipen-ID
  bezug text,
  gesendet_am timestamptz not null default now()
);

create index if not exists benachrichtigungen_gesendet_user_idx
  on benachrichtigungen_gesendet (user_id, gesendet_am desc);

alter table benachrichtigungen_gesendet enable row level security;

notify pgrst, 'reload schema';
