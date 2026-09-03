import { requireUser } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, json } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { scoped } = await requireUser(req);
    const { storeName, displayName } = await req.json();
    if (!storeName?.trim() || !displayName?.trim()) return json({ error: "Store and display names are required" }, 422);
    const { data, error } = await scoped.rpc("bootstrap_store", {
      store_name: storeName.trim(), owner_display_name: displayName.trim(),
    });
    if (error) throw error;
    return json({ storeId: data }, 201);
  } catch (error) { return errorResponse(error); }
});
