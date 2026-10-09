# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Price Pocket: an offline-friendly Android grocery price catalog shared by a few trusted family members. A Next.js **static export** (`output: "export"` → `out/`) wrapped by Capacitor into an APK. There is no deployed Next.js server; Supabase (Auth, Postgres + RLS, Realtime, Edge Functions) is the only backend. Product photos live in a private Telegram channel, reached only through Edge Functions. Full requirements: [Grocery-Price-App-Complete-Specification.md](Grocery-Price-App-Complete-Specification.md).

## Commands

Uses pnpm 11 and Node 22+.

```bash
pnpm dev                 # UI preview at localhost:3000 (demo mode if no .env.local)
pnpm typecheck           # tsc --noEmit
pnpm lint                # eslint (ignores android/, out/, supabase/functions/)
pnpm test                # vitest run (jsdom)
pnpm vitest run features/products/types.test.ts   # single test file
pnpm vitest run -t "test name"                     # single test by name
pnpm build               # static export to out/
pnpm android:sync        # build + cap sync android
pnpm android:open        # open in Android Studio
cd android && ./gradlew assembleDebug   # debug APK (gradlew.bat on Windows)
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs typecheck, lint, test, build in that order.

Supabase: `supabase db push` (migrations), `supabase functions deploy`, `supabase secrets set TELEGRAM_BOT_TOKEN=... TELEGRAM_CHANNEL_ID=...`.

## Architecture

**Static-export constraints.** Everything client-side is `"use client"`; no server components doing data fetching, no API routes, no `next/image` optimization. Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are allowed in the app env, since they get bundled into the APK. Secrets (Telegram token, service role key) exist only in Edge Functions.

**Demo mode.** When the Supabase env vars are missing, `isSupabaseConfigured()` ([infrastructure/supabase/client.ts](infrastructure/supabase/client.ts)) returns false. `AuthGate` then provides a hard-coded demo `StoreSession` (`demo: true`) and the product store uses demo data persisted in localStorage. Any new data path must check `store.demo || !isSupabaseConfigured()` and keep working in that mode.

**Provider chain.** [app/page.tsx](app/page.tsx) holds all screens in one file. They are wrapped by language provider → `AuthGate` ([features/auth/auth-gate.tsx](features/auth/auth-gate.tsx), which handles sign-in, create/join store, and provides `StoreSession` with `storeId`/`role`/`userId`) → `ProductStoreProvider` ([features/products/product-store.tsx](features/products/product-store.tsx)). Components use the `useStoreSession()` and `useProducts()` hooks.

**Offline-first product writes.** `ProductStoreProvider` applies changes optimistically in React state with `syncState: "PENDING"`, then calls `persistProductMutation` ([infrastructure/sync/product-outbox.ts](infrastructure/sync/product-outbox.ts)). That function writes the mutation to the SQLite `sync_outbox` table, tries to send it to Supabase, and deletes it on success or bumps `attempt_count` on failure. `refresh()` first flushes the outbox in order, stopping at the first failure, then re-reads products and categories and caches products into SQLite ([infrastructure/sqlite/](infrastructure/sqlite/)). Refresh is triggered by Supabase Realtime `postgres_changes` on `products`/`categories`/`product_photos` filtered by `store_id`, and by Capacitor Network reconnect. SQLite and the outbox are **no-ops off native** (`Capacitor.isNativePlatform()`), so in the browser, writes go directly to Supabase.

**Database owns derived fields.** Triggers in [supabase/migrations/202609030001_initial_schema.sql](supabase/migrations/202609030001_initial_schema.sql) set `normalized_name`, `created_by`/`updated_by`, `updated_at`, increment `version` on update, and insert `price_history` rows when `price_khr` changes. Don't recompute these server-side in app code. The client's local versions are only optimistic. Remote rows use snake_case and are mapped to camelCase types ([features/products/types.ts](features/products/types.ts)) by `fromRemote*` functions in the product store. Products are soft-deleted (`status: "ARCHIVED"`, `deleted_at`). Categories are bilingual (`name_en`/`name_km`, with legacy `name`).

**Authorization.** Roles are `OWNER | EDITOR | VIEWER` per store (`store_members`). RLS policies use the `is_store_member` / `has_store_role` SQL helpers. Store bootstrap and invites go through SQL functions (`bootstrap_store`, `create_store_invite`, `accept_store_invite`) called from the matching Edge Functions. Schema changes go in new timestamped files in `supabase/migrations/`.

**Edge Functions** ([supabase/functions/](supabase/functions/)) are Deno code (`npm:` imports, `Deno.env`) and are excluded from eslint and tsc. Each one calls `requireUser(req)` from `_shared/auth.ts`, which returns a user-scoped client (RLS applies) plus an admin client. Permission checks go through `requireProductRole` on the scoped client before any admin or Telegram action. Use `json`/`errorResponse` from `_shared/http.ts`. `errorResponse` maps error message text to a status code ("authentication" → 401, "permission/role/forbidden" → 403), so error wording matters.

**Photos.** The client converts photos to WebP of at most 512px ([features/photos/image-processor.ts](features/photos/image-processor.ts)) and uploads them with a SHA-256 hash. `upload-product-photo` checks the hash, posts the photo to Telegram, and upserts `product_photos` with an incremented `version`. Downloads always go through `download-product-photo`, so Telegram file URLs (which carry the token) never reach the client. They are cached by `productId-sha256` in memory and in Capacitor Filesystem ([features/photos/use-product-photo.ts](features/photos/use-product-photo.ts)).

**i18n.** English/Khmer strings live in the `messages` object in [features/i18n/language.tsx](features/i18n/language.tsx), and the `t(key, vars)` function uses `{var}` interpolation. Every user-facing string needs both `en` and `km` entries. The font is Kantumruy Pro (Khmer + Latin). Prices are whole KHR integers (`priceKhr`).

Path alias: `@/*` → repo root.
