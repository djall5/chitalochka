-- Run after city-game.sql. Adds decor while retaining all existing prices and footprints.
begin;
create or replace function public.city_catalog()
returns table(item_id text, price integer, width integer, height integer)
language sql immutable set search_path = pg_catalog, pg_temp
as $$ values
    ('cottage', 60, 3, 2),
    ('townhouse', 90, 3, 2),
    ('library', 120, 4, 3),
    ('playground', 80, 4, 3),
    ('police', 130, 4, 3),
    ('fire', 130, 4, 3),
    ('school', 150, 5, 3),
    ('bakery', 90, 3, 2),
    ('tree', 20, 2, 2),
    ('birch', 25, 2, 2),
    ('fir', 25, 2, 2),
    ('bush', 15, 2, 1),
    ('lilac', 20, 2, 2),
    ('berryBush', 25, 2, 1),
    ('flowerBox', 20, 3, 1),
    ('roseGarden', 25, 2, 2),
    ('flowers', 15, 2, 1),
    ('bench', 15, 2, 1),
    ('lamp', 20, 1, 1),
    ('fountain', 70, 3, 3); $$;
revoke all on function public.city_catalog() from public, anon, authenticated;
commit;
