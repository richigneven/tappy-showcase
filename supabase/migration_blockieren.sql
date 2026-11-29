-- ============================================================
-- Migration: Andere Gäste blockieren (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Wer jemanden blockiert, sieht dessen Bewertungen und Fotos nicht mehr
-- (überall, auch in Durchschnitten). Der Blockierte merkt davon nichts.
-- Setzt migration_meldungen.sql voraus (Spalte ausgeblendet).
-- ============================================================

create table if not exists blockierungen (
  blockierer uuid not null default auth.uid() references profiles(id) on delete cascade,
  blockiert uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blockierer, blockiert),
  check (blockierer <> blockiert)
);

alter table blockierungen enable row level security;

drop policy if exists "blockierungen_select_eigene" on blockierungen;
create policy "blockierungen_select_eigene" on blockierungen
  for select using (blockierer = auth.uid());
drop policy if exists "blockierungen_insert_eigene" on blockierungen;
create policy "blockierungen_insert_eigene" on blockierungen
  for insert to authenticated with check (blockierer = auth.uid());
drop policy if exists "blockierungen_delete_eigene" on blockierungen;
create policy "blockierungen_delete_eigene" on blockierungen
  for delete using (blockierer = auth.uid());

-- Sichtbarkeit: nicht ausgeblendet (oder eigene) UND nicht blockiert
drop policy if exists "bewertungen_select_sichtbar" on bewertungen;
create policy "bewertungen_select_sichtbar" on bewertungen
  for select using (
    (not ausgeblendet or user_id = auth.uid())
    and not exists (
      select 1 from blockierungen b
      where b.blockierer = auth.uid() and b.blockiert = bewertungen.user_id
    )
  );

drop policy if exists "kneipen_fotos_select_sichtbar" on kneipen_fotos;
create policy "kneipen_fotos_select_sichtbar" on kneipen_fotos
  for select using (
    (not ausgeblendet or hochgeladen_von = auth.uid())
    and not exists (
      select 1 from blockierungen b
      where b.blockierer = auth.uid() and b.blockiert = kneipen_fotos.hochgeladen_von
    )
  );

notify pgrst, 'reload schema';
