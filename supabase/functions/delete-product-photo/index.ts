import { requireProductRole, requireUser } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, json } from "../_shared/http.ts";
import { deleteTelegramMessage } from "../_shared/telegram.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const context = await requireUser(req);
    const { productId } = await req.json();
    await requireProductRole(context, productId, ["OWNER", "EDITOR"]);
    const { data: photo } = await context.admin.from("product_photos").select("telegram_message_id").eq("product_id", productId).maybeSingle();
    const { error } = await context.admin.from("product_photos").delete().eq("product_id", productId);
    if (error) throw error;
    if (photo?.telegram_message_id) await deleteTelegramMessage(photo.telegram_message_id).catch(() => undefined);
    return json({ deleted: true });
  } catch (error) { return errorResponse(error); }
});
