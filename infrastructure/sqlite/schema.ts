export const LOCAL_DATABASE_NAME = "price_pocket";
export const LOCAL_DATABASE_VERSION = 1;

export const LOCAL_SCHEMA_V1 = `
create table if not exists local_products (
  id text primary key not null,
  store_id text not null,
  category_id text,
  barcode text,
  item_code text,
  name text not null,
  normalized_name text not null,
  price_khr integer not null,
  status text not null,
  version integer not null,
  remote_updated_at text,
  deleted_at text,
  sync_state text not null default 'SYNCED'
);
create index if not exists idx_local_products_name on local_products(store_id, status, normalized_name);
create index if not exists idx_local_products_barcode on local_products(store_id, barcode);
create index if not exists idx_local_products_item_code on local_products(store_id, item_code);

create table if not exists local_product_photos (
  product_id text primary key not null,
  store_id text not null,
  content_sha256 text not null,
  photo_version integer not null,
  local_path text,
  remote_updated_at text,
  cache_state text not null
);

create table if not exists sync_outbox (
  mutation_id text primary key not null,
  store_id text not null,
  entity_type text not null,
  entity_id text not null,
  operation text not null,
  payload_json text not null,
  dependency_mutation_id text,
  attempt_count integer not null default 0,
  next_attempt_at text,
  last_error_code text,
  created_at text not null
);
create index if not exists idx_sync_outbox_created on sync_outbox(created_at);

create table if not exists sync_cursors (
  store_id text not null,
  table_name text not null,
  last_updated_at text,
  last_id text,
  primary key (store_id, table_name)
);
`;
