import { Capacitor } from "@capacitor/core";
import type { Product } from "@/features/products/types";
import { openLocalDatabase } from "./database";

export async function readCachedProducts(storeId: string): Promise<Product[]> {
  if (!Capacitor.isNativePlatform()) return [];
  const database = await openLocalDatabase();
  const result = await database?.query(
    "select * from local_products where store_id = ? order by normalized_name",
    [storeId],
  );
  return (result?.values ?? []).map((row) => ({
    id: String(row.id), storeId: String(row.store_id), name: String(row.name),
    normalizedName: String(row.normalized_name), priceKhr: Number(row.price_khr),
    barcode: row.barcode ? String(row.barcode) : undefined,
    itemCode: row.item_code ? String(row.item_code) : undefined,
    categoryId: row.category_id ? String(row.category_id) : undefined,
    status: row.status as Product["status"], version: Number(row.version),
    updatedAt: String(row.remote_updated_at ?? new Date(0).toISOString()),
    updatedBy: "Store member", syncState: row.sync_state as Product["syncState"],
    photoColor: "#4f8064",
  }));
}

export async function cacheProducts(products: Product[]) {
  if (!Capacitor.isNativePlatform()) return;
  const database = await openLocalDatabase();
  for (const product of products) {
    await database?.run(
      `insert or replace into local_products
       (id,store_id,category_id,barcode,item_code,name,normalized_name,price_khr,status,version,remote_updated_at,deleted_at,sync_state)
       values (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [product.id, product.storeId, product.categoryId ?? null, product.barcode ?? null, product.itemCode ?? null,
        product.name, product.normalizedName, product.priceKhr, product.status, product.version,
        product.updatedAt, product.status === "ARCHIVED" ? product.updatedAt : null, product.syncState ?? "SYNCED"],
    );
  }
}
