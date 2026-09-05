create extension if not exists pgcrypto;

create type public.store_role as enum ('OWNER', 'EDITOR', 'VIEWER');
create type public.product_status as enum ('ACTIVE', 'ARCHIVED');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  currency_code char(3) not null default 'KHR' check (currency_code = 'KHR'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.store_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create table public.store_invites (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  token_hash text not null unique,
  role public.store_role not null check (role <> 'OWNER'),
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  accepted_by uuid references auth.users(id),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  name_en text not null check (char_length(name_en) between 1 and 60),
  name_km text not null check (char_length(name_km) between 1 and 60),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index uq_categories_store_name
  on public.categories(store_id, lower(name)) where deleted_at is null;
create unique index uq_categories_store_name_en
  on public.categories(store_id, lower(name_en)) where deleted_at is null;
create unique index uq_categories_store_name_km
  on public.categories(store_id, lower(name_km)) where deleted_at is null;

create table public.products (
  id uuid primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid references public.categories(id),
  barcode text,
  item_code text,
  name text not null check (char_length(name) between 1 and 160),
  normalized_name text not null default '',
  price_khr integer not null check (price_khr >= 0),
  status public.product_status not null default 'ACTIVE',
  version bigint not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint barcode_format check (barcode is null or barcode ~ '^[0-9A-Za-z._-]{3,64}$'),
  constraint item_code_length check (item_code is null or char_length(item_code) between 1 and 40)
);

create unique index uq_products_store_barcode
  on public.products(store_id, barcode) where barcode is not null and deleted_at is null;
create unique index uq_products_store_item_code
  on public.products(store_id, lower(item_code)) where item_code is not null and deleted_at is null;
create index idx_products_store_updated on public.products(store_id, updated_at, id);
create index idx_products_store_normalized_name on public.products(store_id, normalized_name);

create table public.product_photos (
  product_id uuid primary key references public.products(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  telegram_file_id text not null,
  telegram_file_unique_id text,
  telegram_message_id bigint not null,
  mime_type text not null default 'image/webp' check (mime_type = 'image/webp'),
  byte_size integer not null check (byte_size > 0 and byte_size <= 5242880),
  width integer not null check (width between 1 and 512),
  height integer not null check (height between 1 and 512),
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  version bigint not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_product_photos_store_updated on public.product_photos(store_id, updated_at, product_id);

create table public.price_history (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  old_price_khr integer not null check (old_price_khr >= 0),
  new_price_khr integer not null check (new_price_khr >= 0),
  changed_by uuid not null references auth.users(id),
  changed_at timestamptz not null default now(),
  product_version bigint not null
);

create index idx_price_history_product_changed on public.price_history(product_id, changed_at desc);

create or replace function public.is_store_member(target_store_id uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_members
    where store_id = target_store_id and user_id = auth.uid()
  );
$$;

create or replace function public.has_store_role(target_store_id uuid, allowed_roles public.store_role[])
returns boolean language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_members
    where store_id = target_store_id and user_id = auth.uid() and role = any(allowed_roles)
  );
$$;

revoke all on function public.is_store_member(uuid) from public;
revoke all on function public.has_store_role(uuid, public.store_role[]) from public;
grant execute on function public.is_store_member(uuid) to authenticated;
grant execute on function public.has_store_role(uuid, public.store_role[]) to authenticated;

create or replace function public.normalize_product_name()
returns trigger language plpgsql set search_path = public as $$
begin
  new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
  new.normalized_name := lower(new.name);
  new.barcode := nullif(btrim(new.barcode), '');
  new.item_code := nullif(btrim(new.item_code), '');
  return new;
end;
$$;

create or replace function public.prepare_product_write()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then new.created_by := auth.uid(); end if;
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.version := old.version + 1; end if;
  return new;
end;
$$;

create or replace function public.record_price_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.price_khr is distinct from old.price_khr then
    insert into public.price_history(store_id, product_id, old_price_khr, new_price_khr, changed_by, product_version)
    values (new.store_id, new.id, old.price_khr, new.price_khr, new.updated_by, new.version);
  end if;
  return new;
end;
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end;
$$;

create trigger products_normalize before insert or update of name, barcode, item_code on public.products
for each row execute function public.normalize_product_name();
create trigger products_prepare before insert or update on public.products
for each row execute function public.prepare_product_write();
create trigger products_price_history after update of price_khr on public.products
for each row execute function public.record_price_change();
create trigger categories_touch before update on public.categories
for each row execute function public.touch_updated_at();
create trigger stores_touch before update on public.stores
for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles
for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.store_invites enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_photos enable row level security;
alter table public.price_history enable row level security;

create policy profiles_read_self_or_store_member on public.profiles for select to authenticated
using (user_id = auth.uid() or exists (
  select 1 from public.store_members mine
  join public.store_members theirs on theirs.store_id = mine.store_id
  where mine.user_id = auth.uid() and theirs.user_id = profiles.user_id
));
create policy profiles_update_self on public.profiles for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy profiles_insert_self on public.profiles for insert to authenticated
with check (user_id = auth.uid());

create policy stores_read_member on public.stores for select to authenticated
using (public.is_store_member(id));
create policy stores_update_owner on public.stores for update to authenticated
using (public.has_store_role(id, array['OWNER']::public.store_role[]))
with check (public.has_store_role(id, array['OWNER']::public.store_role[]));

create policy members_read_member on public.store_members for select to authenticated
using (public.is_store_member(store_id));

create policy invites_read_owner on public.store_invites for select to authenticated
using (public.has_store_role(store_id, array['OWNER']::public.store_role[]));

create policy categories_read_member on public.categories for select to authenticated
using (public.is_store_member(store_id));
create policy categories_insert_editor on public.categories for insert to authenticated
with check (public.has_store_role(store_id, array['OWNER','EDITOR']::public.store_role[]));
create policy categories_update_editor on public.categories for update to authenticated
using (public.has_store_role(store_id, array['OWNER','EDITOR']::public.store_role[]))
with check (public.has_store_role(store_id, array['OWNER','EDITOR']::public.store_role[]));

create policy products_read_member on public.products for select to authenticated
using (public.is_store_member(store_id));
create policy products_insert_editor on public.products for insert to authenticated
with check (public.has_store_role(store_id, array['OWNER','EDITOR']::public.store_role[]));
create policy products_update_editor on public.products for update to authenticated
using (public.has_store_role(store_id, array['OWNER','EDITOR']::public.store_role[]))
with check (public.has_store_role(store_id, array['OWNER','EDITOR']::public.store_role[]));

create policy photos_read_member on public.product_photos for select to authenticated
using (public.is_store_member(store_id));

create policy history_read_member on public.price_history for select to authenticated
using (public.is_store_member(store_id));

create or replace function public.bootstrap_store(store_name text, owner_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_store_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  if exists (select 1 from public.store_members where user_id = auth.uid()) then
    raise exception 'user already belongs to a store';
  end if;
  insert into public.profiles(user_id, display_name) values (auth.uid(), btrim(owner_display_name))
    on conflict (user_id) do update set display_name = excluded.display_name;
  insert into public.stores(name, created_by) values (btrim(store_name), auth.uid()) returning id into new_store_id;
  insert into public.store_members(store_id, user_id, role) values (new_store_id, auth.uid(), 'OWNER');
  return new_store_id;
end;
$$;

revoke all on function public.bootstrap_store(text, text) from public;
grant execute on function public.bootstrap_store(text, text) to authenticated;

create or replace function public.create_store_invite(
  target_store_id uuid,
  invite_token_hash text,
  invite_role public.store_role
) returns uuid language plpgsql security definer set search_path = public as $$
declare new_invite_id uuid;
begin
  if not public.has_store_role(target_store_id, array['OWNER']::public.store_role[]) then
    raise exception 'owner role required';
  end if;
  if invite_role = 'OWNER' then raise exception 'cannot invite owner'; end if;
  insert into public.store_invites(store_id, token_hash, role, created_by, expires_at)
  values (target_store_id, invite_token_hash, invite_role, auth.uid(), now() + interval '24 hours')
  returning id into new_invite_id;
  return new_invite_id;
end;
$$;

create or replace function public.accept_store_invite(invite_token_hash text)
returns uuid language plpgsql security definer set search_path = public as $$
declare accepted_invite public.store_invites%rowtype;
begin
  if auth.uid() is null then raise exception 'authentication required'; end if;
  update public.store_invites
  set accepted_by = auth.uid(), accepted_at = now()
  where token_hash = invite_token_hash
    and accepted_at is null and revoked_at is null and expires_at > now()
  returning * into accepted_invite;
  if not found then raise exception 'invitation is invalid or expired'; end if;
  insert into public.store_members(store_id, user_id, role)
  values (accepted_invite.store_id, auth.uid(), accepted_invite.role)
  on conflict (store_id, user_id) do update set role = excluded.role, updated_at = now();
  return accepted_invite.store_id;
end;
$$;

revoke all on function public.create_store_invite(uuid, text, public.store_role) from public;
revoke all on function public.accept_store_invite(text) from public;
grant execute on function public.create_store_invite(uuid, text, public.store_role) to authenticated;
grant execute on function public.accept_store_invite(text) to authenticated;

alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.product_photos;
alter publication supabase_realtime add table public.store_members;
