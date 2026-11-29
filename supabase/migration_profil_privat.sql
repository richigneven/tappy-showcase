-- ============================================================
-- Migration: Private Profilangaben schützen (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Bisher konnte jeder bei öffentlichen Profilen ALLE Spalten lesen
-- (Geschmack, 18+-Bestätigung, payout_email). Jetzt dürfen Besucher und
-- andere Nutzer nur noch die öffentlichen Spalten lesen. Das eigene
-- vollständige Profil liefert die Funktion eigenes_profil().
-- Wer eine neue Spalte in profiles anlegt, die andere sehen sollen, muss
-- sie unten in der grant-Liste ergänzen.
-- ============================================================

revoke select on profiles from anon, authenticated;
grant select (
  id, display_name, avatar_url, profil_oeffentlich, created_at,
  stammkneipe_id, getraenke_vorliebe
) on profiles to anon, authenticated;

-- Eigenes Profil mit allen Spalten (Geschmack, 18+ usw.)
create or replace function eigenes_profil()
returns setof profiles
language sql
stable
security definer
set search_path = public
as $$
  select * from profiles where id = auth.uid();
$$;

revoke all on function eigenes_profil() from public, anon;
grant execute on function eigenes_profil() to authenticated;

notify pgrst, 'reload schema';
