"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { demoProducts } from "./demo-data";
import { normalizeProductName, type Category, type Product, type ProductDraft } from "./types";
import { useStoreSession } from "@/features/auth/store-session";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";
import { flushProductMutations, persistProductMutation } from "@/infrastructure/sync/product-outbox";
import { Network } from "@capacitor/network";
import { cacheProducts, readCachedProducts } from "@/infrastructure/sqlite/product-cache";

const STORAGE_KEY = "price-pocket-demo-products-v1";

interface ProductStoreValue {
  products: Product[];
  categories: Category[];
  saveProduct: (draft: ProductDraft, id?: string) => Promise<Product>;
  saveCategory: (draft: Pick<Category, "nameEn" | "nameKm">) => Promise<Category>;
  updateCategory: (id: string, draft: Pick<Category, "nameEn" | "nameKm">) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  archiveProduct: (id: string) => void;
  setProductPhoto: (id: string, sha256: string, version: number) => void;
  refresh: () => Promise<void>;
  refreshing: boolean;
  ready: boolean;
}

const ProductStore = createContext<ProductStoreValue | null>(null);

const demoCategories: Category[] = [
  { id: "20000000-0000-4000-8000-000000000001", storeId: "demo-store", nameEn: "Drinks", nameKm: "ភេសជ្ជៈ", sortOrder: 1 },
  { id: "20000000-0000-4000-8000-000000000002", storeId: "demo-store", nameEn: "Noodles", nameKm: "មី", sortOrder: 2 },
  { id: "20000000-0000-4000-8000-000000000003", storeId: "demo-store", nameEn: "Dairy", nameKm: "ផលិតផលទឹកដោះគោ", sortOrder: 3 },
  { id: "20000000-0000-4000-8000-000000000004", storeId: "demo-store", nameEn: "Snacks", nameKm: "អាហារសម្រន់", sortOrder: 4 },
];

export function ProductStoreProvider({ children }: { children: React.ReactNode }) {
  const store = useStoreSession();
  const storageKey = `${STORAGE_KEY}:${store.storeId}`;
  const [products, setProducts] = useState<Product[]>(store.demo ? demoProducts : []);
  const [categories, setCategories] = useState<Category[]>(store.demo ? demoCategories : []);
  const [refreshing, setRefreshing] = useState(false);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (store.demo || !isSupabaseConfigured()) return;
    setRefreshing(true);
    try {
      const supabase = getSupabaseClient();
      await flushProductMutations(supabase, store.storeId);
      const [productResult, categoryResult] = await Promise.all([
        supabase.from("products").select("*,product_photos(content_sha256,version)").eq("store_id", store.storeId).order("normalized_name"),
        supabase.from("categories").select("id,store_id,name,name_en,name_km,sort_order").eq("store_id", store.storeId).is("deleted_at", null).order("sort_order").order("name_en"),
      ]);
      if (productResult.data) {
        const mapped = productResult.data.map(fromRemoteProduct);
        setProducts(mapped);
        await cacheProducts(mapped);
      }
      if (categoryResult.data) setCategories(categoryResult.data.map(fromRemoteCategory));
    } finally {
      setRefreshing(false);
    }
  }, [store.demo, store.storeId]);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored) {
      try {
        setProducts(JSON.parse(stored) as Product[]);
      } catch {
        window.localStorage.removeItem(storageKey);
      }
    }
    setReady(true);
    if (!store.demo && isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      void readCachedProducts(store.storeId).then((cached) => { if (cached.length) setProducts(cached); });
      void refresh();
      const channel = supabase.channel(`store-data:${store.storeId}`).on("postgres_changes", {
        event: "*", schema: "public", table: "products", filter: `store_id=eq.${store.storeId}`,
      }, () => void refresh()).on("postgres_changes", {
        event: "*", schema: "public", table: "categories", filter: `store_id=eq.${store.storeId}`,
      }, () => void refresh()).on("postgres_changes", {
        event: "*", schema: "public", table: "product_photos", filter: `store_id=eq.${store.storeId}`,
      }, () => void refresh()).subscribe();
      let removeNetworkListener: (() => Promise<void>) | undefined;
      void Network.addListener("networkStatusChange", (status) => { if (status.connected) void refresh(); })
        .then((handle) => { removeNetworkListener = () => handle.remove(); });
      return () => { void supabase.removeChannel(channel); void removeNetworkListener?.(); };
    }
  }, [refresh, storageKey, store.demo, store.storeId]);

  useEffect(() => {
    if (ready) window.localStorage.setItem(storageKey, JSON.stringify(products));
  }, [products, ready, storageKey]);

  const saveProduct = useCallback(async (draft: ProductDraft, id?: string) => {
    const now = new Date().toISOString();
    const created: Product = {
      id: id ?? crypto.randomUUID(),
      storeId: store.storeId,
      name: draft.name.trim(),
      normalizedName: normalizeProductName(draft.name),
      priceKhr: draft.priceKhr,
      barcode: draft.barcode?.trim() || undefined,
      itemCode: draft.itemCode?.trim() || undefined,
      categoryId: draft.categoryId || undefined,
      photoColor: "#4f8064",
      status: "ACTIVE",
      version: 1,
      updatedAt: now,
      updatedBy: store.displayName,
      syncState: "PENDING",
    };

    setProducts((current) => {
      const existing = current.find((product) => product.id === id);
      if (!existing) return [created, ...current];
      return current.map((product) =>
        product.id === id
          ? { ...existing, ...created, id: existing.id, version: existing.version + 1 }
          : product,
      );
    });
    if (!store.demo && isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      const payload = {
        ...(!id ? { id: created.id, store_id: store.storeId, created_by: store.userId } : {}), name: created.name,
        normalized_name: created.normalizedName, price_khr: created.priceKhr,
        barcode: created.barcode ?? null, item_code: created.itemCode ?? null,
        category_id: created.categoryId ?? null,
        status: "ACTIVE", updated_by: store.userId,
      };
      const mutationId = crypto.randomUUID();
      const synced = await persistProductMutation(supabase, {
        mutationId, storeId: store.storeId, productId: created.id,
        operation: id ? "UPDATE" : "CREATE", payload, createdAt: now,
      });
      const syncState: Product["syncState"] = synced ? "SYNCED" : "PENDING";
      setProducts((current) => current.map((item) => item.id === created.id ? { ...item, syncState } : item));
      return { ...created, syncState };
    }
    return created;
  }, [store]);

  const saveCategory = useCallback(async (draft: Pick<Category, "nameEn" | "nameKm">) => {
    const category: Category = {
      id: crypto.randomUUID(), storeId: store.storeId,
      nameEn: draft.nameEn.trim(), nameKm: draft.nameKm.trim(), sortOrder: categories.length,
    };
    if (!store.demo && isSupabaseConfigured()) {
      const { error } = await getSupabaseClient().from("categories").insert({
        id: category.id, store_id: store.storeId, name: category.nameEn,
        name_en: category.nameEn, name_km: category.nameKm, sort_order: category.sortOrder,
      });
      if (error) throw error;
    }
    setCategories((current) => [...current, category]);
    return category;
  }, [categories.length, store.demo, store.storeId]);

  const updateCategory = useCallback(async (id: string, draft: Pick<Category, "nameEn" | "nameKm">) => {
    const nameEn = draft.nameEn.trim();
    const nameKm = draft.nameKm.trim();
    if (!store.demo && isSupabaseConfigured()) {
      const { error } = await getSupabaseClient().from("categories")
        .update({ name: nameEn, name_en: nameEn, name_km: nameKm }).eq("id", id);
      if (error) throw error;
    }
    setCategories((current) => current.map((category) => category.id === id ? { ...category, nameEn, nameKm } : category));
  }, [store.demo]);

  const deleteCategory = useCallback(async (id: string) => {
    if (!store.demo && isSupabaseConfigured()) {
      const supabase = getSupabaseClient();
      const { error: productError } = await supabase.from("products")
        .update({ category_id: null }).eq("store_id", store.storeId).eq("category_id", id);
      if (productError) throw productError;
      const { error } = await supabase.from("categories").update({ deleted_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    }
    setProducts((current) => current.map((product) => product.categoryId === id ? { ...product, categoryId: undefined } : product));
    setCategories((current) => current.filter((category) => category.id !== id));
  }, [store.demo, store.storeId]);

  const setProductPhoto = useCallback((id: string, sha256: string, version: number) => {
    setProducts((current) => current.map((product) => product.id === id
      ? { ...product, photoSha256: sha256, photoVersion: version }
      : product));
  }, []);

  const archiveProduct = useCallback((id: string) => {
    setProducts((current) =>
      current.map((product) =>
        product.id === id
          ? { ...product, status: "ARCHIVED", updatedAt: new Date().toISOString(), syncState: "PENDING" }
          : product,
      ),
    );
    if (!store.demo && isSupabaseConfigured()) {
      const now = new Date().toISOString();
      void persistProductMutation(getSupabaseClient(), {
        mutationId: crypto.randomUUID(), storeId: store.storeId, productId: id,
        operation: "ARCHIVE", payload: { status: "ARCHIVED", deleted_at: now, updated_by: store.userId }, createdAt: now,
      });
    }
  }, [store]);

  const value = useMemo(() => ({ products, categories, saveProduct, saveCategory, updateCategory, deleteCategory, archiveProduct, setProductPhoto, refresh, refreshing, ready }), [products, categories, saveProduct, saveCategory, updateCategory, deleteCategory, archiveProduct, setProductPhoto, refresh, refreshing, ready]);
  return <ProductStore.Provider value={value}>{children}</ProductStore.Provider>;
}

function fromRemoteProduct(row: Record<string, unknown>): Product {
  const photo = row.product_photos as { content_sha256?: string; version?: number } | null;
  return {
    id: String(row.id), storeId: String(row.store_id), name: String(row.name),
    normalizedName: String(row.normalized_name), priceKhr: Number(row.price_khr),
    barcode: row.barcode ? String(row.barcode) : undefined,
    itemCode: row.item_code ? String(row.item_code) : undefined,
    categoryId: row.category_id ? String(row.category_id) : undefined,
    status: row.status as Product["status"], version: Number(row.version),
    updatedAt: String(row.updated_at), updatedBy: "Store member", syncState: "SYNCED",
    photoColor: "#4f8064", photoSha256: photo?.content_sha256, photoVersion: photo?.version,
  };
}

function fromRemoteCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id), storeId: String(row.store_id),
    nameEn: String(row.name_en ?? row.name ?? ""), nameKm: String(row.name_km ?? row.name ?? ""),
    sortOrder: Number(row.sort_order ?? 0),
  };
}

export function useProducts() {
  const value = useContext(ProductStore);
  if (!value) throw new Error("useProducts must be used inside ProductStoreProvider");
  return value;
}
