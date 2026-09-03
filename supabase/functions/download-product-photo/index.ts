import { requireProductRole, requireUser } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, json } from "../_shared/http.ts";
import { downloadTelegramFile } from "../_shared/telegram.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const context = await requireUser(req);
    const productId = new URL(req.url).searchParams.get("productId");
    if (!productId) return json({ error: "Product is required" }, 422);
    await requireProductRole(context, productId, ["OWNER", "EDITOR", "VIEWER"]);
    const { data: photo, error } = await context.scoped.from("product_photos").select("telegram_file_id,content_sha256,byte_size").eq("product_id", productId).single();
    if (error || !photo) return json({ error: "Photo not found" }, 404);
    const etag = `"${photo.content_sha256}"`;
    if (req.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers: { ...corsHeaders, ETag: etag } });
    const source = await downloadTelegramFile(photo.telegram_file_id);
    return new Response(source.body, {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "image/webp", "Content-Length": String(photo.byte_size), ETag: etag, "Cache-Control": "private, max-age=86400" },
    });
  } catch (error) { return errorResponse(error); }
});
