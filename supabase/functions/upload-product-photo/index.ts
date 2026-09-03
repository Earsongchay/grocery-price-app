import { requireProductRole, requireUser } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, json } from "../_shared/http.ts";
import { deleteTelegramMessage, getTelegramFile, uploadTelegramPhoto } from "../_shared/telegram.ts";

const digest = async (blob: Blob) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())),
  (byte) => byte.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const context = await requireUser(req);
    const form = await req.formData();
    const productId = String(form.get("productId") ?? "");
    const file = form.get("file");
    const width = Number(form.get("width"));
    const height = Number(form.get("height"));
    const claimedHash = String(form.get("sha256") ?? "");
    if (!(file instanceof File) || !productId) return json({ error: "Product and photo are required" }, 422);
    if (file.type !== "image/webp" || file.size <= 0 || file.size > 5 * 1024 * 1024) return json({ error: "Photo must be a WebP smaller than 5 MB" }, 422);
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 512 || height > 512) return json({ error: "Photo dimensions are invalid" }, 422);
    const { product } = await requireProductRole(context, productId, ["OWNER", "EDITOR"]);
    const sha256 = await digest(file);
    if (sha256 !== claimedHash) return json({ error: "Photo integrity check failed" }, 422);
    const { data: existing } = await context.admin.from("product_photos").select("*").eq("product_id", productId).maybeSingle();
    if (existing?.content_sha256 === sha256) return json({ photo: existing, unchanged: true });
    const telegram = await uploadTelegramPhoto(productId, file);
    const telegramFile = getTelegramFile(telegram);
    const row = {
      product_id: productId, store_id: product.store_id,
      telegram_file_id: telegramFile.file_id,
      telegram_file_unique_id: telegramFile.file_unique_id,
      telegram_message_id: telegram.message_id, mime_type: "image/webp",
      byte_size: file.size, width, height, content_sha256: sha256,
      version: (existing?.version ?? 0) + 1, created_by: context.user.id,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await context.admin.from("product_photos").upsert(row).select("product_id,content_sha256,version,width,height,updated_at").single();
    if (error) {
      await deleteTelegramMessage(telegram.message_id).catch(() => undefined);
      throw error;
    }
    if (existing?.telegram_message_id) await deleteTelegramMessage(existing.telegram_message_id).catch(() => undefined);
    return json({ photo: data }, 201);
  } catch (error) { return errorResponse(error); }
});
