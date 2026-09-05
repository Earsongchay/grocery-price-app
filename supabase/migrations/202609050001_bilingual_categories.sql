alter table public.categories add column if not exists name_en text;
alter table public.categories add column if not exists name_km text;

update public.categories
set name_en = coalesce(nullif(btrim(name_en), ''), name),
    name_km = coalesce(nullif(btrim(name_km), ''), name)
where name_en is null or name_km is null;

alter table public.categories alter column name_en set not null;
alter table public.categories alter column name_km set not null;
alter table public.categories add constraint categories_name_en_length check (char_length(name_en) between 1 and 60);
alter table public.categories add constraint categories_name_km_length check (char_length(name_km) between 1 and 60);

create unique index if not exists uq_categories_store_name_en
  on public.categories(store_id, lower(name_en)) where deleted_at is null;
create unique index if not exists uq_categories_store_name_km
  on public.categories(store_id, lower(name_km)) where deleted_at is null;
