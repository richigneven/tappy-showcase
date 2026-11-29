-- ============================================================
-- Migration: Kneipentyp „Anderer Trinkspot“ (10.11.2026)
-- Im Supabase SQL Editor ausführen
--
-- Für Späti, Park, Bierwagen, fliegende Händler usw.
-- („Brauereigaststätte“ heißt in der App jetzt „Wirtshaus“,
-- der Schlüssel brauereigaststaette bleibt gleich.)
-- ============================================================

alter table kneipen drop constraint if exists kneipen_kneipentyp_check;
alter table kneipen add constraint kneipen_kneipentyp_check
  check (kneipentyp in (
    'pub', 'bar', 'cocktailbar', 'sportsbar', 'biergarten',
    'club', 'brauereigaststaette', 'weinbar', 'rooftop_bar',
    'shisha_lounge', 'alkoholfreie_bar', 'anderer_trinkspot'
  ));

alter table kneipen drop constraint if exists kneipen_weitere_kneipentypen_check;
alter table kneipen add constraint kneipen_weitere_kneipentypen_check
  check (weitere_kneipentypen <@ array[
    'pub', 'bar', 'cocktailbar', 'sportsbar', 'biergarten',
    'club', 'brauereigaststaette', 'weinbar', 'rooftop_bar',
    'shisha_lounge', 'alkoholfreie_bar', 'anderer_trinkspot'
  ]::text[]);

notify pgrst, 'reload schema';
