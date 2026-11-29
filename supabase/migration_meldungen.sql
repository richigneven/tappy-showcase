-- ============================================================
-- Migration: Inhalte melden (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Angemeldete Nutzer können Bewertungen, Fotos und Kneipen melden.
-- Jede Meldung landet in der Tabelle meldungen und (über /api/meldung)
-- als Datei auf dem Branch "feedback" (Ordner meldungen/).
-- Ab 3 offenen Meldungen verschiedener Nutzer wird eine Bewertung bzw.
-- ein Foto vorläufig ausgeblendet (Spalte ausgeblendet). Der Verfasser
-- sieht seinen Inhalt weiter. Kneipen werden nie automatisch ausgeblendet.
-- ============================================================

create table if not exists meldungen (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  gemeldet_von uuid default auth.uid() references auth.users(id) on delete set null,
  art text not null check (art in ('bewertung', 'foto', 'kneipe')),
  ziel_id uuid not null,
  grund text not null check (grund in (
    'beleidigend', 'spam', 'unpassend', 'geschlossen',
    'falsche_daten', 'doppelt', 'sonstiges'
  )),
  text text check (char_length(text) <= 1000),
  status text not null default 'offen'
    check (status in ('offen', 'erledigt', 'verworfen')),
  -- Jeder meldet denselben Inhalt nur einmal
  unique (gemeldet_von, art, ziel_id)
);

alter table meldungen enable row level security;

-- Nur eigene Meldungen anlegen; lesen kann sie niemand über die App
drop policy if exists "meldungen_insert_eigene" on meldungen;
create policy "meldungen_insert_eigene" on meldungen
  for insert to authenticated with check (gemeldet_von = auth.uid());

-- Ausblenden von Bewertungen und Fotos
alter table bewertungen add column if not exists ausgeblendet boolean not null default false;
alter table kneipen_fotos add column if not exists ausgeblendet boolean not null default false;

-- Ausgeblendetes sehen nur noch die Verfasser selbst. Gilt automatisch für
-- alle Abfragen (Detailseite, Durchschnitt, Karte, Vorschläge).
drop policy if exists "bewertungen_select_all" on bewertungen;
drop policy if exists "bewertungen_select_sichtbar" on bewertungen;
create policy "bewertungen_select_sichtbar" on bewertungen
  for select using (not ausgeblendet or user_id = auth.uid());

drop policy if exists "kneipen_fotos_select_all" on kneipen_fotos;
drop policy if exists "kneipen_fotos_select_sichtbar" on kneipen_fotos;
create policy "kneipen_fotos_select_sichtbar" on kneipen_fotos
  for select using (not ausgeblendet or hochgeladen_von = auth.uid());

-- Nach jeder Meldung zählen; ab 3 verschiedenen Meldern ausblenden
create or replace function meldung_pruefen()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.art in ('bewertung', 'foto') and (
    select count(distinct gemeldet_von) from meldungen
    where art = new.art and ziel_id = new.ziel_id and status = 'offen'
  ) >= 3 then
    if new.art = 'bewertung' then
      update bewertungen set ausgeblendet = true where id = new.ziel_id;
    else
      update kneipen_fotos set ausgeblendet = true where id = new.ziel_id;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists meldung_nach_insert on meldungen;
create trigger meldung_nach_insert
  after insert on meldungen
  for each row execute function meldung_pruefen();

-- Nutzer dürfen ihre Bewertung bearbeiten, aber die Ausblendung nicht
-- selbst aufheben. Nur Funktionen wie meldung_pruefen (laufen als
-- Besitzer, nicht als "authenticated") oder der SQL Editor ändern sie.
create or replace function ausblendung_schuetzen()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.ausgeblendet := old.ausgeblendet;
  end if;
  return new;
end;
$$;

drop trigger if exists bewertungen_ausblendung_schuetzen on bewertungen;
create trigger bewertungen_ausblendung_schuetzen
  before update on bewertungen
  for each row execute function ausblendung_schuetzen();

notify pgrst, 'reload schema';
