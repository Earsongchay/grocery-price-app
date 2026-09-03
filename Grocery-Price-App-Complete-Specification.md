# Grocery Price App

## Complete Product and Technical Specification

**Version:** 1.0  
**Status:** Ready for implementation  
**Primary platform:** Android APK  
**Currency:** Cambodian riel (KHR)  
**Application stack:** Next.js, Capacitor, SQLite, Supabase, Telegram Bot API  
**Hosting model:** No self-hosted server and no hosted Next.js runtime

---

## 1. Purpose

This application helps a small family grocery store look up product prices without memorizing them or calling the store owner.

The store owner and one family member install the same Android APK. Both phones connect to one shared Supabase database. Product photos are stored in a private Telegram channel through authenticated Supabase Edge Functions. Each phone maintains a local SQLite cache so existing prices and photos remain available without internet access.

The first release is a focused product and price catalog. It is not a complete point-of-sale or inventory system.

## 2. Problem statement

The store has products without visible price labels. A family member occasionally watches the store but does not remember every price. The current process requires calling the owner repeatedly.

The application must provide a fast answer to one question:

> What is the selling price of this product?

The user must be able to find the answer by scanning a barcode, searching a product name, entering an item code, or recognizing a product photo.

## 3. Goals

1. Show a product's selling price in a few seconds.
2. Let the owner maintain the catalog from her phone.
3. Keep both phones synchronized through Supabase.
4. Continue working when the shop has no internet connection.
5. Store product photos without paying for a dedicated file server.
6. Keep Telegram and Supabase privileged secrets out of the APK.
7. Provide recoverable backups if a phone, Telegram channel, or Supabase project is lost.
8. Keep the interface simple enough for a non-technical shop owner.

## 4. Non-goals for version 1

The following are explicitly outside this specification:

- Checkout and cart management
- Receipt generation or printing
- Inventory quantity tracking
- Low-stock alerts
- Customer accounts
- Supplier management
- Purchasing and purchase orders
- Profit, accounting, or tax reports
- Online ordering
- Multiple stores
- iOS distribution
- Public web application
- Desktop administration dashboard
- Employee scheduling
- Telegram as the product database

These features may be added later without changing the core product identity or store-membership model.

## 5. Users and roles

### 5.1 Owner

The owner manages the store catalog.

Permissions:

- View and search all products
- Scan barcodes
- Add, edit, archive, and restore products
- Add, replace, and remove product photos
- Change prices
- View price history
- Manage categories
- Invite and remove store members
- Change member roles
- Export and restore backups
- View synchronization status

### 5.2 Editor

An editor helps maintain the catalog.

Permissions:

- View and search all products
- Scan barcodes
- Add and edit products
- Change prices
- Add or replace photos
- View price history
- Manage categories
- Cannot manage members
- Cannot restore a full backup

### 5.3 Viewer

A viewer uses the catalog while watching the store.

Permissions:

- View and search products
- Scan barcodes
- View prices and price history
- Refresh and synchronize local data
- Cannot change shared data

### 5.4 Initial assignment

- The first account creates the store and becomes `OWNER`.
- The owner invites the second account as `EDITOR` or `VIEWER`.
- The owner and family member must use separate Supabase Auth accounts.
- Passwords and sessions must not be shared.

## 6. Product scope

### 6.1 Required version 1 features

1. Authentication
2. Store creation and joining by invitation
3. Product catalog
4. Product photo capture and selection
5. Telegram photo upload and retrieval
6. Barcode scanning
7. Name, barcode, and item-code search
8. KHR price display and editing
9. Price history
10. Categories
11. Two-phone synchronization
12. Offline product and photo cache
13. Offline mutation queue
14. Member and role management
15. Backup and restore
16. Basic application settings
17. Error, loading, empty, and offline states

## 7. System architecture

```mermaid
flowchart TD
    N["Next.js static application"] --> C["Capacitor Android APK"]
    C --> L["Local SQLite and files"]
    C --> A["Supabase Auth"]
    C --> D["Supabase Postgres"]
    C --> R["Supabase Realtime"]
    C --> F["Supabase Edge Functions"]
    F --> T["Private Telegram channel"]
```

### 7.1 Component responsibilities

| Component | Responsibility |
| --- | --- |
| Next.js | Screens, client-side navigation, forms, validation, and UI state |
| Capacitor | APK shell, Android lifecycle, camera, barcode scanning, filesystem, network status, and sharing |
| Local SQLite | Offline catalog, synchronization cursor, pending mutations, and photo-cache metadata |
| Capacitor Filesystem | Locally cached WebP photos and generated backup files |
| Supabase Auth | User identities and sessions |
| Supabase Postgres | Authoritative store, member, product, category, photo metadata, and price history data |
| Supabase Realtime | Notify online phones about shared database changes |
| Supabase Edge Functions | Secure Telegram upload, download, replacement, and deletion operations |
| Telegram private channel | Remote product-photo bytes |

### 7.2 Hosting boundary

There is no deployed Next.js server. The Next.js application is statically exported and bundled into the APK.

The application must not use features that require a Next.js runtime server:

- API routes
- Server Actions
- Middleware
- Request-time server-side rendering
- Incremental static regeneration
- Default Next.js server image optimization
- Server-only environment variables

Supabase is the managed backend. Edge Functions are hosted by Supabase; the project does not require a separately managed VPS or container host.

## 8. Technology decisions

### 8.1 Frontend

- Next.js App Router
- TypeScript with strict mode
- React
- Static export using `output: "export"`
- A mobile-first component system; Tailwind CSS is acceptable
- React Hook Form and Zod are recommended for forms
- TanStack Query is recommended for online query state
- Repository pattern for local/remote product access

### 8.2 Mobile runtime

- Capacitor Android
- Minimum Android API level: 26 unless device requirements require a lower level
- `@capacitor/camera`
- `@capacitor/filesystem`
- `@capacitor/network`
- `@capacitor/share`
- `@capacitor-community/sqlite`
- A maintained Capacitor barcode-scanner plugin based on ML Kit

The exact barcode plugin must be pinned to a version compatible with the selected Capacitor major version.

### 8.3 Backend

- Supabase Auth
- Supabase Postgres
- Supabase Realtime
- Supabase Edge Functions
- PostgreSQL Row Level Security
- Telegram Bot API
- One private Telegram channel with the bot added as an administrator

### 8.4 Images

- Input: camera capture or selected image
- Allowed input MIME types: JPEG, PNG, and WebP
- Maximum input size: 5 MB
- Convert before upload to WebP
- Maximum dimensions: 512 by 512 pixels, preserving aspect ratio
- Target size: 30–150 KB
- Remote upload method: Telegram `sendDocument` to preserve the prepared WebP bytes
- Local cache: Capacitor application data directory

## 9. Next.js and Capacitor configuration

### 9.1 Next.js

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
```

### 9.2 Capacitor

```ts
// capacitor.config.ts
import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.family.groceryprice",
  appName: "Grocery Price",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
};

export default config;
```

### 9.3 Client environment values

Only publishable values may be bundled into the APK:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

The following must never be bundled into the APK:

```text
SUPABASE_SECRET_KEY
SUPABASE_SERVICE_ROLE_KEY
TELEGRAM_BOT_TOKEN
TELEGRAM_CHANNEL_ID
```

## 10. Domain model

### 10.1 Store

A store is the data-isolation boundary. Version 1 exposes one store per account, although the schema must not assume that a user can never join another store in the future.

### 10.2 Member

A membership connects a Supabase Auth user to a store and defines the user's role.

### 10.3 Category

A category groups products for browsing. Categories are store-specific.

Examples:

- Drinks
- Noodles
- Snacks
- Household
- Personal care

### 10.4 Product

A product represents one sellable package or variation. Different package sizes must be different products, even if their names are similar.

Example:

- Coca-Cola 330 ml can
- Coca-Cola 1.5 L bottle

### 10.5 Product photo

The database stores photo metadata and Telegram identifiers. It does not store the photo bytes.

### 10.6 Price history

Every change to `price_khr` produces an immutable history record through a database trigger. Clients cannot directly insert, edit, or delete price-history rows.

## 11. Authoritative Supabase schema

The following schema is the required logical design. Migration scripts may split it into multiple files, but table and column semantics must remain consistent.

### 11.1 Extensions and enums

```sql
create extension if not exists pgcrypto;

create type public.store_role as enum ('OWNER', 'EDITOR', 'VIEWER');
create type public.product_status as enum ('ACTIVE', 'ARCHIVED');
```

### 11.2 Profiles

```sql
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

### 11.3 Stores and membership

```sql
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
```

Raw invitation codes must never be stored. Store only a SHA-256 hash. Invitation codes expire after 24 hours and can be used once.

### 11.4 Categories

```sql
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (store_id, name)
);
```

### 11.5 Products

```sql
create table public.products (
  id uuid primary key,
  store_id uuid not null references public.stores(id) on delete cascade,
  category_id uuid references public.categories(id),
  barcode text,
  item_code text,
  name text not null check (char_length(name) between 1 and 160),
  normalized_name text not null,
  price_khr integer not null check (price_khr >= 0),
  status public.product_status not null default 'ACTIVE',
  version bigint not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint barcode_format check (
    barcode is null or barcode ~ '^[0-9A-Za-z._-]{3,64}$'
  ),
  constraint item_code_length check (
    item_code is null or char_length(item_code) between 1 and 40
  )
);

create unique index uq_products_store_barcode
  on public.products(store_id, barcode)
  where barcode is not null and deleted_at is null;

create unique index uq_products_store_item_code
  on public.products(store_id, lower(item_code))
  where item_code is not null and deleted_at is null;

create index idx_products_store_updated
  on public.products(store_id, updated_at, id);

create index idx_products_store_normalized_name
  on public.products(store_id, normalized_name);
```

Client-generated UUIDs are required so products created offline already have stable IDs.

`normalized_name` is a lowercase, trimmed, whitespace-collapsed search value. The database must compute or validate it through a trigger rather than trusting arbitrary client input.

### 11.6 Product photos

```sql
create table public.product_photos (
  product_id uuid primary key references public.products(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  telegram_file_id text not null,
  telegram_file_unique_id text,
  telegram_message_id bigint not null,
  mime_type text not null default 'image/webp',
  byte_size integer not null check (byte_size > 0),
  width integer check (width > 0),
  height integer check (height > 0),
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  version bigint not null default 1 check (version > 0),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_product_photos_store_updated
  on public.product_photos(store_id, updated_at, product_id);
```

`telegram_file_id` is used by the configured bot to retrieve the file. `telegram_file_unique_id` is useful for deduplication and diagnostics but cannot be used to download a file.

### 11.7 Price history

```sql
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

create index idx_price_history_product_changed
  on public.price_history(product_id, changed_at desc);
```

### 11.8 Updated-at and price-history triggers

The database must provide triggers with these effects:

1. Set `updated_at = now()` on shared-row updates.
2. Set `updated_by = auth.uid()` for product changes made by authenticated clients.
3. Increment product `version` once per update.
4. Normalize product names.
5. Insert `price_history` only when `price_khr` changes.
6. Set `changed_by` from the authenticated actor, never from untrusted request data.

Service-role calls made by Edge Functions must explicitly pass the verified actor ID to approved database functions when `auth.uid()` is unavailable.

### 11.9 Data relationships

```mermaid
erDiagram
    AUTH_USER ||--|| PROFILE : has
    AUTH_USER ||--o{ STORE_MEMBER : joins
    STORE ||--o{ STORE_MEMBER : contains
    STORE ||--o{ CATEGORY : defines
    STORE ||--o{ PRODUCT : owns
    CATEGORY o|--o{ PRODUCT : groups
    PRODUCT ||--o| PRODUCT_PHOTO : has
    PRODUCT ||--o{ PRICE_HISTORY : records
```

## 12. Row Level Security

RLS must be enabled on every table in the `public` schema.

### 12.1 Authorization helpers

Implement audited `security definer` helper functions:

```sql
public.is_store_member(target_store_id uuid) returns boolean
public.has_store_role(target_store_id uuid, allowed_roles store_role[]) returns boolean
```

Requirements:

- Owned by a dedicated migration/admin role
- `security definer`
- `stable`
- Fixed `search_path`
- Execute permission granted only where necessary
- Must compare membership against `auth.uid()`
- Must not accept a user ID from the client

### 12.2 Required policy behavior

| Table | Read | Create/update/delete |
| --- | --- | --- |
| profiles | User's own profile; store members may read display names needed by history | User can update own profile |
| stores | Store members | Owner only, except secure bootstrap function |
| store_members | Members of the same store | Owner only through secure function |
| store_invites | Owner | Owner through secure functions; acceptance through authenticated function |
| categories | Store members | Owner and editor |
| products | Store members | Owner and editor |
| product_photos | Store members may read metadata | Edge Functions only |
| price_history | Store members | Trigger only; no client writes |

### 12.3 Owner invariants

- A store must always have at least one owner.
- An owner cannot remove or demote the final owner.
- An invitation cannot assign the `OWNER` role.
- Owner transfer requires promoting another member first.

### 12.4 RLS security tests

Automated tests must prove:

1. An unauthenticated caller cannot read store data.
2. A user outside the store cannot read or mutate store data by guessing UUIDs.
3. A viewer cannot change a product or photo.
4. An editor cannot manage members.
5. An authenticated store member cannot access another store.
6. A client cannot insert price history directly.
7. A client cannot write Telegram identifiers directly.
8. Removing membership immediately prevents new remote reads.

## 13. Authentication and onboarding

### 13.1 Authentication method

Version 1 uses Supabase email and password authentication.

- Email verification may be enabled for production.
- Password reset requires internet access.
- Supabase session tokens are stored using an appropriate secure Capacitor storage mechanism.
- Never store plaintext passwords.

### 13.2 Offline application unlock

After a successful online login, the application may allow offline read-only access to cached store data.

Optional local convenience security:

- Four- or six-digit device PIN
- Biometric unlock when available

This local unlock does not replace Supabase authentication and must not authorize remote requests after the Supabase session expires.

### 13.3 Create-store flow

1. User signs up or signs in.
2. If the user has no membership, show `Create store` and `Join store`.
3. User enters store name.
4. Authenticated `bootstrap-store` Edge Function or transactional RPC creates the store and owner membership atomically.
5. App initializes local SQLite state for the store.

### 13.4 Invitation flow

1. Owner selects a role and creates an invitation.
2. Backend generates a cryptographically random code.
3. Backend stores only its SHA-256 hash and returns the raw code once.
4. Owner shares the code manually.
5. Second user signs in and enters the code.
6. Backend validates unused, unexpired invitation and atomically creates membership.
7. Invite becomes used and cannot be replayed.

## 14. Product requirements

### 14.1 Product fields

| Field | Required | Rules |
| --- | --- | --- |
| Name | Yes | 1–160 characters |
| Selling price | Yes | Whole KHR amount, zero or greater |
| Barcode | No | Unique within active products in the store |
| Item code | No | Unique case-insensitively within active products |
| Category | No | Must belong to the same store |
| Photo | No | One current photo per product |
| Status | Yes | `ACTIVE` or `ARCHIVED` |

### 14.2 Add product

The user can add a product from:

- The Add button
- A barcode scan that has no matching product
- A category screen

Required behavior:

- Generate product UUID on the device.
- Validate price and name before saving.
- Check local duplicate barcode immediately.
- Recheck uniqueness at Supabase when online.
- Save locally and enqueue synchronization if offline.
- Allow product creation without a photo or barcode.
- If opened from an unknown barcode scan, prefill the barcode.

### 14.3 Edit product

- Owner and editor can modify allowed fields.
- Price changes are visually distinguished from other changes.
- Save button is disabled when no field changed.
- Successful online updates return the authoritative version and timestamp.
- Offline updates are marked `Pending sync`.
- Do not overwrite `created_at` or `created_by`.

### 14.4 Archive and restore

Normal product removal is a soft archive:

- Set `status = ARCHIVED`.
- Set `deleted_at` for synchronization tombstone behavior.
- Hide archived products from normal search.
- Owner can view and restore archived products.
- Restoration must recheck barcode and item-code uniqueness.
- Physical database deletion is not part of ordinary UI behavior.

## 15. Barcode scanning

### 15.1 Supported behavior

- Request camera permission when the scanner is first opened.
- Display a clear scanning frame.
- Support common retail formats available through the selected ML Kit plugin, including EAN-13, EAN-8, UPC-A, UPC-E, and Code 128.
- Normalize whitespace around scanned values.
- Do not remove meaningful leading zeroes.
- Stop the scanner after a successful detection to prevent duplicate navigation.

### 15.2 Scan result

If one active product matches:

- Open product price view immediately.

If no product matches:

- Show `Product not found`.
- Owner/editor sees `Add this product` with barcode prefilled.
- Viewer sees a search option only.

If camera permission is denied:

- Explain how to enable it in Android settings.
- Provide manual barcode entry and name search.

## 16. Search and browsing

### 16.1 Search inputs

Search active products by:

- Product name
- Exact barcode
- Exact or partial item code
- Category

### 16.2 Search behavior

- Use local SQLite first so results are immediate and work offline.
- Normalize case and repeated whitespace.
- Debounce typed search by approximately 150–250 ms.
- Barcode exact match ranks first.
- Item-code exact match ranks second.
- Name prefix matches rank before name-contains matches.
- Default product list is alphabetic by normalized name.
- Recently opened products may appear on the home screen.

### 16.3 Price presentation

The product details screen must emphasize the price:

```text
COCA-COLA 330 ML

          2,500៛

Updated today at 8:30 PM by Mom
```

Formatting rules:

- Store price as integer KHR.
- Display grouping separators.
- Display `៛` consistently.
- Never use floating-point calculations for stored money.
- Price must remain readable in bright shop lighting.

## 17. Telegram photo subsystem

### 17.1 Telegram setup

1. Create a Telegram bot using BotFather.
2. Create a private Telegram channel dedicated to application photos.
3. Add the bot as channel administrator with permission to post and delete messages.
4. Store the bot token and channel ID as Supabase secrets.
5. Never expose the bot token, Telegram file URL, or channel credentials to the APK.

### 17.2 Why Edge Functions are mandatory

Telegram file-download URLs contain the bot token. Returning those URLs to the APK would reveal the token to anyone who inspects application traffic or decompiles the APK.

All Telegram operations must therefore be proxied through authenticated Supabase Edge Functions.

### 17.3 Edge Function: `upload-product-photo`

**Authentication:** Valid Supabase user JWT  
**Authorization:** `OWNER` or `EDITOR` for the product's store  
**Input:** Multipart form data containing `productId`, WebP file, SHA-256, width, and height  
**Output:** Current photo metadata without Telegram credentials

Processing:

1. Validate authenticated user.
2. Load product and verify store role.
3. Validate MIME type, byte size, dimensions, and supplied content hash.
4. Recalculate SHA-256 and reject mismatch.
5. Send WebP using Telegram `sendDocument` with an internal caption containing product ID only.
6. Read `file_id`, `file_unique_id`, and `message_id` from Telegram response.
7. Upsert `product_photos` using the verified user as actor.
8. If replacing a photo, delete the old Telegram message after the database update succeeds.
9. If database update fails, attempt to delete the newly uploaded Telegram message.
10. Return sanitized photo metadata.

Idempotency:

- If the current photo has the same SHA-256, return existing metadata without uploading again.
- Repeated client retries must not create unnecessary duplicate current-photo rows.

### 17.4 Edge Function: `download-product-photo`

**Authentication:** Valid Supabase user JWT  
**Authorization:** Any current member of the product's store  
**Input:** Product ID  
**Output:** Image bytes

Processing:

1. Validate user and store membership.
2. Read current `telegram_file_id` from the database.
3. Call Telegram `getFile`.
4. Download the temporary Telegram file internally.
5. Stream bytes to the authenticated phone.
6. Set `Content-Type`, `Content-Length`, and an ETag derived from content SHA-256.
7. Do not return or log the Telegram token-bearing URL.

Responses:

- `200`: Photo returned
- `304`: Client cache is current when conditional request is supported
- `401`: Missing or invalid user session
- `403`: User is not a store member
- `404`: Product or photo not found
- `502`: Telegram is temporarily unavailable

### 17.5 Edge Function: `delete-product-photo`

**Authorization:** Owner or editor  
**Behavior:** Delete current photo metadata and attempt to delete the Telegram channel message.

If Telegram deletion fails after authorization succeeds, record a sanitized error for cleanup but do not expose the bot token. An orphaned private-channel message is preferable to blocking catalog use indefinitely.

### 17.6 Local photo caching

Cache key:

```text
storeId/productId/photoVersion/contentSha256.webp
```

Rules:

- Check local filesystem before calling the download function.
- Verify stored hash when a download completes.
- Write to a temporary filename, then atomically promote it to the final cache path.
- Replace cache only after a successful complete download.
- Remove older versions lazily.
- Use a placeholder when offline and the current photo has never been cached.
- Product lookup must still work if photo retrieval fails.

## 18. Realtime synchronization

### 18.1 Authoritative and local data

- Supabase Postgres is authoritative for shared data.
- SQLite is authoritative only for unsynchronized local operations and cached reads.
- Telegram is authoritative only for current remote photo bytes referenced by `product_photos`.

### 18.2 Realtime subscriptions

While online and authenticated, subscribe to changes for the active store on:

- `products`
- `product_photos`
- `categories`
- `store_members`

Price history can be pulled when its screen opens; a realtime subscription is optional.

Every received event must be validated against active store context before writing to SQLite.

### 18.3 Pull synchronization

Realtime is not a replacement for reconciliation. The application must run pull synchronization:

- After login
- On application foreground
- When connectivity returns
- After a realtime subscription reconnects
- On manual refresh

Use a per-table cursor consisting of `(updated_at, id)` to avoid missing rows with identical timestamps. Include archived/tombstone rows.

### 18.4 Push synchronization

Pending local mutations are processed FIFO with dependency ordering:

1. Category creates/updates
2. Product creates/updates
3. Photo uploads/deletions
4. Product archives/restores

Each operation uses a client-generated UUID as its mutation ID. A completed mutation must never be applied twice after an application restart.

### 18.5 Conflict rule

Version 1 uses **last successful server write wins per submitted field set**.

Requirements:

- Queue only changed fields, not entire stale product snapshots.
- Database increments `version` for every accepted update.
- A later synchronized change to the same field may replace an earlier value.
- Price history records every accepted price transition.
- UI shows the latest authoritative server value after synchronization.
- Failed uniqueness checks are not silently discarded; show an action-required conflict.

This rule is acceptable because the store has two trusted users and a small edit volume.

### 18.6 Synchronization status

The UI must expose:

```text
Synced
Syncing
Offline — changes saved on this phone
Sync failed — tap to retry
Action required — resolve a conflict
```

Also show `Last synced` with a local date and time.

## 19. Local SQLite design

SQLite migrations must be versioned independently from Supabase migrations.

### 19.1 Required local tables

```sql
create table local_products (
  id text primary key,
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

create table local_categories (
  id text primary key,
  store_id text not null,
  name text not null,
  sort_order integer not null,
  remote_updated_at text,
  deleted_at text,
  sync_state text not null default 'SYNCED'
);

create table local_product_photos (
  product_id text primary key,
  store_id text not null,
  content_sha256 text not null,
  photo_version integer not null,
  local_path text,
  remote_updated_at text,
  cache_state text not null
);

create table sync_outbox (
  mutation_id text primary key,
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

create table sync_cursors (
  store_id text not null,
  table_name text not null,
  last_updated_at text,
  last_id text,
  primary key (store_id, table_name)
);

create table app_settings (
  key text primary key,
  value_json text not null
);
```

### 19.2 SQLite indexes

Create indexes for:

- `(store_id, status, normalized_name)`
- `(store_id, barcode)`
- `(store_id, lower(item_code))`
- Outbox operations ordered by creation time

### 19.3 Retry policy

- Network errors: exponential backoff with jitter
- Authentication errors: pause and request sign-in
- Validation or uniqueness errors: stop retrying and show action required
- Telegram `5xx`/temporary failures: retry
- Telegram authorization/configuration errors: stop and show service configuration error to owner
- Maximum automatic delay: approximately five minutes while the app is active
- Persist retry state across application restarts

## 20. Screen specification

### 20.1 Splash and startup

Responsibilities:

- Initialize Capacitor plugins
- Open and migrate SQLite
- Restore session
- Load cached store and products
- Determine online state
- Start synchronization when possible

Do not block cached catalog access solely because initial remote synchronization is slow.

### 20.2 Sign in

Fields:

- Email
- Password

Actions:

- Sign in
- Create account
- Forgot password

States:

- Loading
- Invalid credentials
- No network
- Account requires verification

### 20.3 Store setup

Displayed when authenticated user has no membership.

Actions:

- Create a store
- Join using invitation code

### 20.4 Home/product list

Contains:

- Store name
- Connection/sync indicator
- Search field
- Scan button
- Add button for owner/editor
- Category shortcuts
- Recently viewed products
- Product list with thumbnail, name, and price

### 20.5 Scanner

Contains:

- Camera preview
- Scan frame
- Torch toggle when supported
- Close button
- Manual code entry
- Camera-permission explanation

### 20.6 Product details

Contains:

- Large product photo or placeholder
- Product name
- Very large KHR price
- Barcode and item code when present
- Category
- Last updated time and actor
- Edit action for owner/editor
- Price history action

### 20.7 Add/edit product

Fields:

- Photo capture/select/remove
- Name
- Selling price
- Barcode with scan action
- Item code
- Category

Actions:

- Save
- Archive for an existing product
- Cancel

Validation messages must be understandable and placed beside the relevant field.

### 20.8 Price history

Show newest entries first:

| Date/time | Old price | New price | Changed by |
| --- | ---: | ---: | --- |
| 3 Sep, 8:30 PM | 2,500៛ | 3,000៛ | Mom |

### 20.9 Categories

- List active categories
- Add, rename, reorder, and archive categories
- Archiving a category does not archive its products; products become uncategorized

### 20.10 Members

Owner-only management actions:

- View members and roles
- Generate invitation code
- Change editor/viewer role
- Remove a member
- Promote another member to owner

### 20.11 Backup and restore

Owner-only restore; owner/editor may export if desired.

Contains:

- Export CSV
- Export metadata JSON
- Export complete ZIP
- Restore from complete ZIP
- Last successful backup time
- Clear warning before restore

### 20.12 Settings

- Display name
- Store name for owner
- Local PIN/biometric preference
- Cache size
- Clear photo cache
- Synchronize now
- Sign out
- Application version

## 21. Backup and restore

### 21.1 Metadata JSON

The metadata export contains:

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-09-03T13:30:00Z",
  "store": {},
  "categories": [],
  "products": [],
  "productPhotos": [],
  "priceHistory": []
}
```

Secrets, auth tokens, passwords, Telegram bot tokens, and token-bearing URLs must never be exported.

### 21.2 CSV export

CSV includes at minimum:

```text
product_id,name,barcode,item_code,category,price_khr,status,updated_at
```

CSV is intended for human inspection and spreadsheet use, not full restoration.

### 21.3 Complete ZIP

```text
grocery-backup-YYYY-MM-DD-HHmm.zip
├── manifest.json
├── products.json
├── price-history.json
└── photos/
    ├── <product-id>.webp
    └── ...
```

Creation process:

1. Pull latest database state.
2. Download missing current photos through the authenticated Edge Function.
3. Verify SHA-256 for every image.
4. Create ZIP locally on the phone.
5. Use Android share sheet to save to Telegram, Google Drive, or another location.

For a large catalog, download photos sequentially or with low concurrency to avoid exhausting device memory.

### 21.4 Restore

Restore is owner-only and requires internet.

1. Select ZIP through Android file picker.
2. Validate manifest and supported schema version.
3. Validate JSON and every photo hash before making remote changes.
4. Show counts and request confirmation.
5. Merge categories and products by stable UUID.
6. For foreign backups or missing UUID matches, use barcode then item code as secondary matching keys.
7. Report conflicts before overwriting existing products.
8. Upload restored photos through `upload-product-photo`.
9. Pull a complete synchronization after restoration.
10. Produce a restore report with successful, skipped, and failed counts.

Do not make a destructive replace-all restore in version 1.

## 22. Error handling

### 22.1 Principles

- Never lose a locally entered price because of a network failure.
- Never block price lookup because a photo failed.
- Never show raw database, Telegram, JWT, or stack-trace details to users.
- Log sanitized technical context for diagnosis.
- Every recoverable error has a retry action.

### 22.2 Required user-facing errors

| Condition | User message/behavior |
| --- | --- |
| Offline | Show cached data and offline indicator |
| Product not found | Offer search or add-product action according to role |
| Duplicate barcode | Identify existing product and offer to open it |
| Photo upload failure | Keep local photo and retry later |
| Photo download failure | Show placeholder; price remains visible |
| Expired session | Preserve pending work, request sign-in, then resume sync |
| Membership removed | Stop remote access, clear sensitive remote session, retain cache only until sign-out policy runs |
| Telegram unavailable | Keep metadata and local photo; retry later |
| Supabase unavailable | Continue local lookup and queue permitted changes |
| Backup invalid | Do not import anything; show validation failure |

## 23. Security requirements

1. Enable RLS on all public tables.
2. Use separate user accounts.
3. Keep Telegram token and channel ID in Supabase secrets.
4. Keep Supabase secret/service-role keys out of the APK and Git repository.
5. Use only the Supabase publishable key in the APK.
6. Authenticate every Edge Function request.
7. Authorize against current store membership inside every Edge Function.
8. Validate product ownership rather than trusting submitted `storeId`.
9. Limit accepted image types and sizes.
10. Calculate hashes server-side before accepting photo metadata.
11. Redact authorization headers, bot tokens, and Telegram download URLs from logs.
12. Use HTTPS only.
13. Never enable Android cleartext network traffic for production.
14. Apply database constraints in addition to client validation.
15. Rate-limit photo functions per authenticated user when abuse becomes possible.
16. Revoke sessions when an account is believed compromised.
17. Provide a bot-token rotation procedure.

## 24. Privacy requirements

The catalog should contain product information only. Do not store customer information, personal health data, payment-card data, or employee records.

User email addresses remain inside Supabase Auth and membership administration. Product-photo captions sent to Telegram must not contain user names, prices, phone numbers, or other unnecessary data.

## 25. Performance requirements

Target catalog size for version 1:

- Up to 10,000 products
- One current photo per product
- Two to five store members

Targets on a normal Android phone:

- Cached startup usable within 2 seconds
- Local text search results within 150 ms for 10,000 products
- Cached barcode lookup within 300 ms after detection
- Cached product details open within 300 ms
- Price remains visible while photo loads
- Typical compressed photo below 150 KB
- Synchronization uses pagination/batching instead of loading unlimited rows
- Realtime disconnection must not freeze the UI

## 26. Accessibility and usability

- Minimum touch target approximately 44 by 44 CSS pixels
- High-contrast text and controls
- Large price typography
- Do not communicate sync/error state by color alone
- Provide text labels for icons
- Forms keep entered values after validation errors
- Destructive actions require confirmation
- Camera and offline states have plain-language explanations
- Support system font scaling without clipping price or action buttons
- Use simple vocabulary suitable for non-technical users

Khmer localization may be added in version 1 if desired. All visible strings must be centralized so Khmer translation can be added without changing screen components.

## 27. Observability

### 27.1 Client logs

Record locally with bounded retention:

- Application version
- Migration result
- Sync start/end and sanitized error code
- Mutation ID and entity type, not secret payloads
- Photo-cache failures
- Last successful synchronization

### 27.2 Edge Function logs

May include:

- Request/correlation ID
- Supabase user ID
- Store ID
- Product ID
- Operation type
- Telegram HTTP status
- Sanitized error code
- Duration

Must never include:

- Telegram bot token
- Telegram token-bearing file URL
- Supabase secret keys
- User passwords or session tokens
- Complete authorization headers

## 28. Testing strategy

### 28.1 Unit tests

- KHR formatting
- Product-name normalization
- Form validation
- Barcode handling, including leading zeroes
- Offline outbox ordering
- Retry classification
- Merge logic
- Cache-key generation
- Backup manifest validation
- SHA-256 verification

### 28.2 Database tests

- Constraints and indexes
- RLS matrix for owner/editor/viewer/outsider/anonymous
- Owner invariants
- Price-history trigger
- Version increment
- Soft archive and restore uniqueness
- Invitation expiry and one-time use

### 28.3 Edge Function tests

- Missing/invalid JWT
- Wrong-store access
- Viewer upload rejection
- Invalid MIME type and oversized image
- Hash mismatch
- Successful Telegram upload
- Duplicate-hash idempotency
- Telegram failure
- Download proxy never exposes token URL
- Photo replacement cleanup

Telegram calls must be mocked in automated tests. Run a limited manual integration test against a dedicated test channel.

### 28.4 Client integration tests

- Add/edit/archive product online
- Add/edit product offline and synchronize later
- Scan existing and unknown barcode
- Photo upload retry
- Photo download/cache/offline display
- Realtime update from second phone
- Session expiry with pending work
- Duplicate barcode conflict
- Export and restore validation

### 28.5 End-to-end device tests

Use two Android emulators or physical devices:

1. Owner changes a price; second phone receives it.
2. Second phone is offline; it still finds cached price.
3. Editor changes a price offline; it synchronizes when online.
4. Owner replaces photo; second phone downloads new version.
5. Telegram temporarily fails; price lookup still succeeds.
6. Supabase temporarily fails; local catalog still succeeds.
7. Full backup is exported and restored into a test store.

## 29. Acceptance criteria by feature

### 29.1 Authentication and store

- [ ] Two separate accounts can join the same store.
- [ ] A non-member cannot access store data.
- [ ] Owner/editor/viewer permissions match the role matrix.
- [ ] Offline cached lookup is available after at least one successful login and sync.

### 29.2 Product catalog

- [ ] Owner/editor can add a product with name and integer KHR price.
- [ ] Barcode and photo are optional.
- [ ] Duplicate barcode and item code are rejected.
- [ ] Viewer cannot change shared catalog data.
- [ ] Archived products disappear from normal search and can be restored by owner.

### 29.3 Lookup

- [ ] Barcode scan opens a matching product.
- [ ] Unknown barcode can prefill a new product for authorized roles.
- [ ] Search works by name, barcode, and item code.
- [ ] Search works without internet from SQLite.
- [ ] Price is large, correctly formatted, and does not wait for a photo.

### 29.4 Photos

- [ ] Photo is resized and converted before upload.
- [ ] APK never receives the Telegram bot token.
- [ ] Only current store members can download a photo.
- [ ] Downloaded photo is cached and works offline.
- [ ] Failed photo service never prevents price lookup.
- [ ] Replacing a photo invalidates the old local cache version.

### 29.5 Synchronization

- [ ] Changes on one online phone appear on the other.
- [ ] Offline changes survive application restart.
- [ ] Pending changes synchronize when connectivity returns.
- [ ] Reconciliation runs after realtime reconnect.
- [ ] Validation conflicts require user action rather than silent data loss.
- [ ] Last-sync status is visible.

### 29.6 Price history

- [ ] Every accepted price change records old price, new price, user, and server time.
- [ ] Non-price edits do not add price-history entries.
- [ ] Clients cannot alter price history.

### 29.7 Backup

- [ ] CSV and metadata JSON can be exported.
- [ ] Complete ZIP includes current photos with verified hashes.
- [ ] Backup contains no credentials.
- [ ] Invalid backup changes no remote data.
- [ ] Restore reports successes, skips, conflicts, and failures.

## 30. Suggested repository structure

```text
grocery-price-app/
├── android/
├── app/
│   ├── (auth)/
│   ├── (store)/
│   │   ├── products/
│   │   ├── scanner/
│   │   ├── categories/
│   │   ├── members/
│   │   ├── backup/
│   │   └── settings/
│   ├── layout.tsx
│   └── page.tsx
├── components/
├── features/
│   ├── auth/
│   ├── stores/
│   ├── products/
│   ├── photos/
│   ├── scanner/
│   ├── sync/
│   └── backup/
├── infrastructure/
│   ├── sqlite/
│   ├── supabase/
│   ├── filesystem/
│   └── capacitor/
├── shared/
│   ├── validation/
│   ├── money/
│   └── errors/
├── supabase/
│   ├── migrations/
│   ├── functions/
│   │   ├── bootstrap-store/
│   │   ├── create-store-invite/
│   │   ├── accept-store-invite/
│   │   ├── upload-product-photo/
│   │   ├── download-product-photo/
│   │   └── delete-product-photo/
│   └── tests/
├── tests/
├── capacitor.config.ts
├── next.config.ts
└── package.json
```

## 31. Implementation rules

1. UI components do not call Supabase or SQLite directly.
2. Product screens depend on a product repository interface.
3. Repository coordinates local-first reads and queued/remote writes.
4. Edge Functions contain all Telegram integration.
5. Database authorization is enforced by RLS even when UI hides an action.
6. Every schema change is a committed migration.
7. Every SQLite schema change increments local database version.
8. Every queued operation is idempotent or has an idempotency key.
9. Never delete pending local work during logout without explicit warning.
10. Never make product price dependent on image availability.

## 32. Delivery plan

### Phase 1 — Foundation

- Initialize Next.js static-export project
- Add Capacitor Android
- Configure environment handling
- Create Supabase project and migrations
- Add authentication
- Implement store bootstrap and invitation
- Implement RLS tests

**Exit condition:** Two accounts can securely access one empty store with correct roles.

### Phase 2 — Local catalog

- Add SQLite migrations
- Implement product/category repositories
- Build product list, details, add, and edit screens
- Add KHR formatting
- Add local search
- Add archive and restore
- Add price history trigger and screen

**Exit condition:** Catalog and price lookup work online and from local cache.

### Phase 3 — Barcode scanner

- Integrate scanner plugin
- Handle permissions
- Implement existing/unknown barcode flows
- Add manual barcode entry

**Exit condition:** A barcode scan opens a product or starts authorized product creation.

### Phase 4 — Telegram photos

- Configure test and production private channels
- Deploy photo Edge Functions
- Add client image resize/WebP conversion
- Add upload/replacement/deletion
- Add secure download proxy
- Add filesystem cache and hash verification

**Exit condition:** Both phones can securely view current photos; cached photos work offline; no token is exposed.

### Phase 5 — Synchronization resilience

- Implement realtime subscriptions
- Implement cursor-based pull sync
- Implement persistent outbox
- Implement retry and conflict states
- Test foreground/network/session transitions

**Exit condition:** Offline changes survive restart and synchronize reliably across two phones.

### Phase 6 — Members, backup, and recovery

- Complete member management
- Add CSV and JSON export
- Add full ZIP export
- Add validated merge restore
- Add local cache management

**Exit condition:** Owner can recover the catalog and photos using a complete backup.

### Phase 7 — Hardening and release

- Complete automated test suites
- Run two-device end-to-end tests
- Audit RLS and APK secrets
- Test Telegram and Supabase outage behavior
- Optimize search and image cache
- Generate signed release APK
- Write owner quick-start instructions

**Exit condition:** All acceptance criteria pass and signed APK is installed on both phones.

## 33. Definition of done

The application is complete when:

1. All required features and acceptance criteria in this document pass.
2. Both real phones can authenticate with separate accounts into the same store.
3. Existing prices can be found offline by name, barcode, or item code.
4. A price changed on one phone synchronizes to the other.
5. Product photos are stored in Telegram and retrieved only through authenticated Edge Functions.
6. Telegram bot token and Supabase privileged keys are absent from the APK, source history, logs, and backups.
7. Offline edits survive process termination and synchronize later.
8. Price history is complete and immutable from the client.
9. A full backup can be exported and successfully restored into a test environment.
10. RLS tests prove cross-store isolation and role enforcement.
11. The signed Android APK installs and starts without a hosted Next.js server.
12. The owner can use the core add, edit, scan, search, and price-update flows without developer assistance.

## 34. Operational setup checklist

### Supabase

- [ ] Create project
- [ ] Configure Auth URLs/settings for Capacitor
- [ ] Apply database migrations
- [ ] Enable RLS
- [ ] Enable realtime for required tables
- [ ] Deploy Edge Functions
- [ ] Set Telegram secrets
- [ ] Run RLS and function tests
- [ ] Record recovery ownership for the Supabase account

### Telegram

- [ ] Create bot
- [ ] Create private photo channel
- [ ] Add bot as administrator
- [ ] Verify upload, download, replace, and delete
- [ ] Keep bot owner account recoverable
- [ ] Document bot-token rotation

### Android

- [ ] Configure camera permission
- [ ] Configure network permission
- [ ] Confirm no cleartext traffic
- [ ] Generate signing key and store it safely
- [ ] Build release APK
- [ ] Test upgrade without losing SQLite data
- [ ] Install on both phones
- [ ] Perform initial full synchronization
- [ ] Export first complete backup

## 35. Cost and service assumptions

This design is intended to stay within free service allowances for a two-phone family store. Supabase plan limits and Telegram Bot API constraints can change, so verify the current official limits before release.

The application must remain usable for cached price lookup if:

- Supabase is temporarily unavailable or a free project is paused
- Telegram photo retrieval is temporarily unavailable
- The phone has no network connection

Photo and cloud availability must never be a prerequisite for viewing an already cached price.

## 36. Official references

- Next.js static export: <https://nextjs.org/docs/app/guides/static-exports>
- Capacitor documentation: <https://capacitorjs.com/docs>
- Supabase JavaScript client: <https://supabase.com/docs/reference/javascript/introduction>
- Supabase Row Level Security: <https://supabase.com/docs/guides/database/postgres/row-level-security>
- Supabase Edge Functions: <https://supabase.com/docs/guides/functions>
- Supabase function secrets: <https://supabase.com/docs/guides/functions/secrets>
- Telegram Bot API: <https://core.telegram.org/bots/api>

---

**End of specification**
