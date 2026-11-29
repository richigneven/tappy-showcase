-- ============================================================
-- Auswertung der Kneipen-Vorschläge (zum Ausführen im SQL Editor)
--
-- Jede Abfrage einzeln markieren und ausführen. Der SQL Editor läuft mit
-- Admin-Rechten und sieht daher alle Nutzer - die Ergebnisse sind Summen,
-- keine Einzelpersonen. Grundlage: vorschlag_anzeigen (gezeigt),
-- vorschlag_feedback (Daumen), checkins (wirklich hingegangen).
-- ============================================================


-- 1. Überblick je Version der Vorschlags-Logik:
--    gezeigt, Daumen hoch/runter, Trefferquote und wie oft man danach
--    (innerhalb von 3 Tagen) dort eingecheckt hat
select
  a.version,
  count(*) as gezeigt,
  count(*) filter (where f.gefallen) as daumen_hoch,
  count(*) filter (where f.gefallen = false) as daumen_runter,
  round(100.0 * count(*) filter (where f.gefallen) / nullif(count(*), 0), 1) as prozent_daumen_hoch,
  count(*) filter (where exists (
    select 1 from checkins c
    where c.user_id = a.user_id
      and (c.kneipe_id = a.kneipe_id or c.osm_id = a.osm_id)
      and c.created_at between a.created_at and a.created_at + interval '3 days'
  )) as danach_eingecheckt
from vorschlag_anzeigen a
left join lateral (
  select f.gefallen from vorschlag_feedback f
  where f.user_id = a.user_id
    and (f.kneipe_id = a.kneipe_id or f.osm_id = a.osm_id)
    and f.created_at between a.created_at and a.created_at + interval '1 hour'
  order by f.created_at
  limit 1
) f on true
group by a.version
order by a.version;


-- 2. Warum "Eher nicht"? Häufigste Gründe
select unnest(gruende) as grund, count(*)
from vorschlag_feedback
where not gefallen
group by grund
order by count(*) desc;


-- 3. Welche Kneipentypen kommen gut bzw. schlecht an?
select
  coalesce(k.kneipentyp, o.kneipentyp) as kneipentyp,
  count(*) filter (where f.gefallen) as daumen_hoch,
  count(*) filter (where not f.gefallen) as daumen_runter,
  round(100.0 * count(*) filter (where f.gefallen) / count(*), 1) as prozent_daumen_hoch
from vorschlag_feedback f
left join kneipen k on k.id = f.kneipe_id
left join osm_kneipen o on o.osm_id = f.osm_id
group by 1
order by count(*) desc;


-- 4. Entwicklung je Woche: gezeigte Vorschläge und Daumen
select
  date_trunc('week', a.created_at)::date as woche,
  count(*) as gezeigt,
  (select count(*) from vorschlag_feedback f
     where f.gefallen and date_trunc('week', f.created_at) = date_trunc('week', a.created_at)) as daumen_hoch,
  (select count(*) from vorschlag_feedback f
     where not f.gefallen and date_trunc('week', f.created_at) = date_trunc('week', a.created_at)) as daumen_runter
from vorschlag_anzeigen a
group by date_trunc('week', a.created_at)
order by woche desc;


-- 5. Stimmung laut Check-ins je Kneipentyp - stimmt unsere Einordnung?
--    (lib/klassifizierung.ts schätzt z. B. Pub = eher gemütlich, Club = Party)
select
  coalesce(k.kneipentyp, o.kneipentyp) as kneipentyp,
  count(*) filter (where c.stimmung = 'ruhig') as ruhig,
  count(*) filter (where c.stimmung = 'gemuetlich') as gemuetlich,
  count(*) filter (where c.stimmung = 'voll') as voll
from checkins c
left join kneipen k on k.id = c.kneipe_id
left join osm_kneipen o on o.osm_id = c.osm_id
where c.stimmung is not null
group by 1
order by count(*) desc;
