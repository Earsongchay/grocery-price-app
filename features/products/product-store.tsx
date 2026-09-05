"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { demoProducts } from "./demo-data";
import { normalizeProductName, type Product, type ProductDraft } from "./types";
import { useStoreSession } from "@/features/auth/store-session";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";
import { flushProductMutations, persistProductMutation } from "@/infrastructure/sync/product-outbox";
import { Network } from "@capacitor/network";
import { cacheProducts, readCachedProducts } from "@/infrastructure/sqlite/product-cache";

const STORAGE_KEY = "price-pocket-demo-products-v1";

interface ProductStoreValue {
  products: Product[];
  saveProduct: (draft: ProductDraft, id?: string) => Promise<Product>;
  archiveProduct: (id: string) => void;
  setProductPhoto: (id: string, sha256: string, version: number) => void;
  ready: boolean;
}

const ProductStore = createContext<ProductStoreValue | null>(null);

export function ProductStoreProvider({ children }: { children: React.ReactNode }) {
  const store = useStoreSession();
  const storageKey = `${STORAGE_KEY}:${store.storeId}`;
  const [products, setProducts] = useState<Product[]>(store.demo ? demoProducts : []);
  const [ready, setReady] = useState(false);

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
      const refresh = async () => {
        await flushProductMutations(supabase, store.storeId);
        const { data } = await supabase.from("products").select("*,product_photos(content_sha256,version)").eq("store_id", store.storeId).order("normalized_name");
        if (data) {
          const mapped = data.map(fromRemoteProduct);
          setProducts(mapped);
          await cacheProducts(mapped);
        }
      };
      void readCachedProducts(store.storeId).then((cached) => { if (cached.length) setProducts(cached); });
      void refresh();
      const channel = supabase.channel(`products:${store.storeId}`).on("postgres_changes", {
        event: "*", schema: "public", table: "products", filter: `store_id=eq.${store.storeId}`,
      }, () => void refresh()).subscribe();
      let removeNetworkListener: (() => Promise<void>) | undefined;
      void Network.addListener("networkStatusChange", (status) => { if (status.connected) void refresh(); })
        .then((handle) => { removeNetworkListener = () => handle.remove(); });
      return () => { void supabase.removeChannel(channel); void removeNetworkListener?.(); };
    }
  }, [storageKey, store.demo, store.storeId]);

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
      category: draft.category?.trim() || undefined,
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

  const value = useMemo(() => ({ products, saveProduct, archiveProduct, setProductPhoto, ready }), [products, saveProduct, archiveProduct, setProductPhoto, ready]);
  return <ProductStore.Provider value={value}>{children}</ProductStore.Provider>;
}

function fromRemoteProduct(row: Record<string, unknown>): Product {
  const photo = row.product_photos as { content_sha256?: string; version?: number } | null;
  return {
    id: String(row.id), storeId: String(row.store_id), name: String(row.name),
    normalizedName: String(row.normalized_name), priceKhr: Number(row.price_khr),
    barcode: row.barcode ? String(row.barcode) : undefined,
    itemCode: row.item_code ? String(row.item_code) : undefined,
    status: row.status as Product["status"], version: Number(row.version),
    updatedAt: String(row.updated_at), updatedBy: "Store member", syncState: "SYNCED",
    photoColor: "#4f8064", photoSha256: photo?.content_sha256, photoVersion: photo?.version,
  };
}

export function useProducts() {
  const value = useContext(ProductStore);
  if (!value) throw new Error("useProducts must be used inside ProductStoreProvider");
  return value;
}
