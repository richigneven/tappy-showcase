-- ============================================================
-- Migration: Konto selbst löschen (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Funktion konto_loeschen(bewertungen_loeschen): löscht das Konto des
-- angemeldeten Nutzers – und nur dieses (auth.uid()).
--   - Immer gelöscht: Login, Profil (Geschmack, Stammkneipe), Check-ins,
--     Vorschlags-Rückmeldungen/-Anzeigen (per "on delete cascade").
--   - Bewertungen: je nach Wahl gelöscht oder ohne Namen behalten.
--   - Eingetragene Kneipen und hochgeladene Fotos bleiben, ohne Namen.
--   - Feedback bleibt ohne Verknüpfung (war schon "on delete set null").
-- Das Profilbild löscht die App vorher über die Storage-API.
-- ============================================================

create or replace function konto_loeschen(bewertungen_loeschen boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Nicht angemeldet';
  end if;

  if bewertungen_loeschen then
    delete from bewertungen where user_id = uid;
  else
    update bewertungen set user_id = null where user_id = uid;
  end if;

  update kneipen set erstellt_von = null where erstellt_von = uid;
  update kneipen_fotos set hochgeladen_von = null where hochgeladen_von = uid;

  -- Löscht über "on delete cascade" auch Profil, Check-ins und
  -- Vorschlags-Daten
  delete from auth.users where id = uid;
end;
$$;

revoke all on function konto_loeschen(boolean) from public, anon;
grant execute on function konto_loeschen(boolean) to authenticated;

notify pgrst, 'reload schema';
