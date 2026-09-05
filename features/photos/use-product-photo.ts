"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";

const memoryCache = new Map<string, string>();

const blobToBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

async function loadProductPhoto(productId: string, sha256: string) {
  const cacheKey = `${productId}-${sha256}.webp`;
  const memory = memoryCache.get(cacheKey);
  if (memory) return memory;
  if (Capacitor.isNativePlatform()) {
    try {
      const cached = await Filesystem.readFile({ path: `product-photos/${cacheKey}`, directory: Directory.Data });
      const url = `data:image/webp;base64,${cached.data}`;
      memoryCache.set(cacheKey, url);
      return url;
    } catch { /* Download below. */ }
  }
  const session = await getSupabaseClient().auth.getSession();
  const token = session.data.session?.access_token;
  const projectUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!token || !projectUrl) return undefined;
  const response = await fetch(`${projectUrl}/functions/v1/download-product-photo?productId=${encodeURIComponent(productId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) return undefined;
  const blob = await response.blob();
  if (Capacitor.isNativePlatform()) {
    await Filesystem.mkdir({ path: "product-photos", directory: Directory.Data, recursive: true });
    const base64 = await blobToBase64(blob);
    await Filesystem.writeFile({ path: `product-photos/${cacheKey}`, directory: Directory.Data, data: base64 });
    const url = `data:image/webp;base64,${base64}`;
    memoryCache.set(cacheKey, url);
    return url;
  }
  const url = URL.createObjectURL(blob);
  memoryCache.set(cacheKey, url);
  return url;
}

export function useProductPhoto(productId: string, sha256?: string, refreshKey = 0) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!sha256 || !isSupabaseConfigured()) { setUrl(undefined); return; }
    let active = true;
    void loadProductPhoto(productId, sha256).then((result) => { if (active) setUrl(result); });
    return () => { active = false; };
  }, [productId, refreshKey, sha256]);
  return url;
}
