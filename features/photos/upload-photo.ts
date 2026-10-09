import { getSupabaseClient } from "@/infrastructure/supabase/client";
import type { PreparedImage } from "./image-processor";

export async function uploadProductPhoto(productId: string, photo: PreparedImage) {
  const form = new FormData();
  form.set("productId", productId); form.set("file", photo.blob, `${productId}.webp`);
  form.set("width", String(photo.width)); form.set("height", String(photo.height)); form.set("sha256", photo.sha256);
  const { data, error } = await getSupabaseClient().functions.invoke("upload-product-photo", { body: form });
  if (error) {
    const context = await error.context?.json?.().catch(() => null) as { error?: string } | null;
    throw new Error(context?.error ?? error.message);
  }
  const uploaded = data?.photo as { content_sha256?: string; version?: number } | undefined;
  return { sha256: uploaded?.content_sha256 ?? photo.sha256, version: uploaded?.version ?? 1 };
}
