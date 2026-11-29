-- ============================================================
-- Migration: Bestätigung "Ich bin 18+" (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Dezentes Häkchen bei der Registrierung und im Profil. Gespeichert wird
-- nur der Zeitpunkt der Bestätigung (null = nicht bestätigt). Blockiert
-- niemanden, dient als Nachweis für die Altersfreigabe in den App Stores.
-- ============================================================

alter table profiles add column if not exists ab18_bestaetigt_am timestamptz;

-- Profil bei der Registrierung anlegen, jetzt mit dem Häkchen aus dem
-- Formular (raw_user_meta_data.ab18)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, display_name, ab18_bestaetigt_am)
  values (
    new.id,
    new.raw_user_meta_data->>'display_name',
    case when (new.raw_user_meta_data->>'ab18') = 'true' then now() end
  );
  return new;
end;
$$ language plpgsql security definer;

notify pgrst, 'reload schema';
