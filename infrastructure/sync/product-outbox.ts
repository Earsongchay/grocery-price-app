import type { SupabaseClient } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { openLocalDatabase } from "@/infrastructure/sqlite/database";

interface ProductMutation {
  mutationId: string;
  storeId: string;
  productId: string;
  operation: "CREATE" | "UPDATE" | "ARCHIVE";
  payload: Record<string, unknown>;
  createdAt: string;
}

async function enqueue(mutation: ProductMutation) {
  if (!Capacitor.isNativePlatform()) return;
  const database = await openLocalDatabase();
  await database?.run(
    `insert or replace into sync_outbox
      (mutation_id, store_id, entity_type, entity_id, operation, payload_json, created_at)
     values (?, ?, 'PRODUCT', ?, ?, ?, ?)`,
    [mutation.mutationId, mutation.storeId, mutation.productId, mutation.operation, JSON.stringify(mutation.payload), mutation.createdAt],
  );
}

async function remove(mutationId: string) {
  if (!Capacitor.isNativePlatform()) return;
  const database = await openLocalDatabase();
  await database?.run("delete from sync_outbox where mutation_id = ?", [mutationId]);
}

async function markFailed(mutationId: string, errorCode: string) {
  if (!Capacitor.isNativePlatform()) return;
  const database = await openLocalDatabase();
  await database?.run(
    "update sync_outbox set attempt_count = attempt_count + 1, last_error_code = ? where mutation_id = ?",
    [errorCode.slice(0, 100), mutationId],
  );
}

async function send(supabase: SupabaseClient, mutation: ProductMutation) {
  const request = mutation.operation === "CREATE"
    ? supabase.from("products").insert(mutation.payload)
    : supabase.from("products").update(mutation.payload).eq("id", mutation.productId);
  const { error } = await request;
  if (error) throw error;
}

export async function persistProductMutation(supabase: SupabaseClient, mutation: ProductMutation) {
  await enqueue(mutation);
  try {
    await send(supabase, mutation);
    await remove(mutation.mutationId);
    return true;
  } catch (error) {
    await markFailed(mutation.mutationId, error instanceof Error ? error.message : "SYNC_FAILED");
    return false;
  }
}

export async function flushProductMutations(supabase: SupabaseClient, storeId: string) {
  if (!Capacitor.isNativePlatform()) return;
  const database = await openLocalDatabase();
  const result = await database?.query(
    "select mutation_id, entity_id, operation, payload_json, created_at from sync_outbox where store_id = ? and entity_type = 'PRODUCT' order by created_at",
    [storeId],
  );
  for (const row of result?.values ?? []) {
    const mutation: ProductMutation = {
      mutationId: String(row.mutation_id), storeId, productId: String(row.entity_id),
      operation: row.operation as ProductMutation["operation"],
      payload: JSON.parse(String(row.payload_json)), createdAt: String(row.created_at),
    };
    try { await send(supabase, mutation); await remove(mutation.mutationId); }
    catch (error) { await markFailed(mutation.mutationId, error instanceof Error ? error.message : "SYNC_FAILED"); break; }
  }
}
