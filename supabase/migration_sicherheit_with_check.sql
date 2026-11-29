-- ============================================================
-- Migration: Sicherheits-Check vom 10.11.2026, Punkte 2, 4 und 7 (29.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- 1. Update-Regeln prüfen künftig auch den NEUEN Zustand (with check):
--    Man darf eigene Zeilen ändern, sie aber nicht auf einen anderen
--    Nutzer umschreiben (z. B. eine Bewertung unter fremdem Namen).
-- 2. Kneipenfotos dürfen nur in den eigenen Ordner hochgeladen werden
--    (Pfad: <kneipe_id>/<user_id>/<datei>, so lädt die App schon heute hoch).
-- 3. handle_new_user mit festem search_path (Supabase-Hinweis).
-- ============================================================

-- 1. Update-Regeln mit with check
drop policy if exists "bewertungen_update_own" on bewertungen;
create policy "bewertungen_update_own" on bewertungen
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kneipen_update_own" on kneipen;
create policy "kneipen_update_own" on kneipen
  for update using (auth.uid() = erstellt_von) with check (auth.uid() = erstellt_von);

drop policy if exists "checkins_update_own" on checkins;
create policy "checkins_update_own" on checkins
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "profiles_update_own" on profiles;
create policy "profiles_update_own" on profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "avatare_update_eigene" on storage.objects;
create policy "avatare_update_eigene" on storage.objects
  for update
  using (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1])
  with check (bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]);

-- 2. Kneipenfotos nur in den eigenen Ordner
drop policy if exists "kneipen_fotos_storage_insert" on storage.objects;
create policy "kneipen_fotos_storage_insert" on storage.objects
  for insert with check (
    bucket_id = 'kneipen-fotos'
    and auth.uid()::text = (storage.foldername(name))[2]
  );

-- 3. Fester search_path für die Registrierungs-Funktion
alter function public.handle_new_user() set search_path = public;

notify pgrst, 'reload schema';
