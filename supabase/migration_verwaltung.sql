-- ============================================================
-- Migration: Meldungen bearbeiten (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Seite /verwaltung (nur für Admins): offene Meldungen ansehen, Inhalte
-- ausblenden, Meldungen verwerfen/erledigen, Kneipen löschen.
-- Admins stehen in einer eigenen Tabelle (nicht in profiles, die man
-- selbst bearbeiten darf). Die Tabelle hat keine Policies: über die App
-- kann sie niemand lesen oder ändern, nur der SQL Editor.
-- Setzt migration_meldungen.sql voraus.
-- ============================================================

create table if not exists admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table admins enable row level security;

create or replace function ist_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

revoke all on function ist_admin() from public, anon;
grant execute on function ist_admin() to authenticated;

-- Offene Meldungen, zusammengefasst je gemeldetem Inhalt
create or replace function meldungen_liste()
returns table (
  art text,
  ziel_id uuid,
  anzahl int,
  gruende text[],
  texte text[],
  letzte timestamptz,
  ausgeblendet boolean,
  kneipe_id uuid,
  kneipe_name text,
  bewertung_sterne int,
  bewertung_text text,
  bewertung_plus text[],
  bewertung_minus text[],
  foto_pfad text,
  verfasser uuid
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not ist_admin() then
    raise exception 'Kein Zugriff';
  end if;

  return query
  select
    m.art,
    m.ziel_id,
    count(*)::int,
    array_agg(m.grund order by m.created_at),
    array_remove(array_agg(m.text order by m.created_at), null),
    max(m.created_at),
    coalesce(b.ausgeblendet, f.ausgeblendet, false),
    k.id,
    k.name,
    b.rating,
    b.kommentar,
    b.positive_aspekte,
    b.negative_aspekte,
    f.storage_path,
    coalesce(b.user_id, f.hochgeladen_von)
  from meldungen m
  left join bewertungen b on m.art = 'bewertung' and b.id = m.ziel_id
  left join kneipen_fotos f on m.art = 'foto' and f.id = m.ziel_id
  left join kneipen k on k.id = coalesce(
    b.kneipe_id, f.kneipe_id, case when m.art = 'kneipe' then m.ziel_id end
  )
  where m.status = 'offen'
  group by m.art, m.ziel_id, b.id, f.id, k.id
  order by max(m.created_at) desc;
end;
$$;

revoke all on function meldungen_liste() from public, anon;
grant execute on function meldungen_liste() to authenticated;

-- Aktionen:
--   ausblenden      Bewertung/Foto verstecken, Meldungen erledigt
--   verwerfen       Inhalt ist in Ordnung: wieder einblenden, Meldungen verworfen
--   erledigt        nur Meldungen abhaken (z. B. Kneipe von Hand korrigiert)
--   kneipe_loeschen Kneipe samt Bewertungen/Fotos löschen, Meldungen erledigt
create or replace function meldung_bearbeiten(p_art text, p_ziel_id uuid, p_aktion text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not ist_admin() then
    raise exception 'Kein Zugriff';
  end if;

  if p_aktion = 'ausblenden' and p_art in ('bewertung', 'foto') then
    if p_art = 'bewertung' then
      update bewertungen set ausgeblendet = true where id = p_ziel_id;
    else
      update kneipen_fotos set ausgeblendet = true where id = p_ziel_id;
    end if;
    update meldungen set status = 'erledigt'
      where art = p_art and ziel_id = p_ziel_id and status = 'offen';

  elsif p_aktion = 'verwerfen' then
    if p_art = 'bewertung' then
      update bewertungen set ausgeblendet = false where id = p_ziel_id;
    elsif p_art = 'foto' then
      update kneipen_fotos set ausgeblendet = false where id = p_ziel_id;
    end if;
    update meldungen set status = 'verworfen'
      where art = p_art and ziel_id = p_ziel_id and status = 'offen';

  elsif p_aktion = 'erledigt' then
    update meldungen set status = 'erledigt'
      where art = p_art and ziel_id = p_ziel_id and status = 'offen';

  elsif p_aktion = 'kneipe_loeschen' and p_art = 'kneipe' then
    delete from kneipen where id = p_ziel_id;
    update meldungen set status = 'erledigt'
      where art = p_art and ziel_id = p_ziel_id and status = 'offen';

  else
    raise exception 'Unbekannte Aktion %', p_aktion;
  end if;
end;
$$;

revoke all on function meldung_bearbeiten(text, uuid, text) from public, anon;
grant execute on function meldung_bearbeiten(text, uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Danach einmalig dich selbst als Admin eintragen (E-Mail anpassen):
-- insert into admins (user_id)
--   select id from auth.users where email = 'deine@mail.de'
--   on conflict do nothing;
