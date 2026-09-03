import { requireUser } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, json } from "../_shared/http.ts";

const hash = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  (byte) => byte.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { scoped } = await requireUser(req);
    const { storeId, role } = await req.json();
    if (!storeId || !["EDITOR", "VIEWER"].includes(role)) return json({ error: "Valid store and role are required" }, 422);
    const raw = crypto.getRandomValues(new Uint32Array(2));
    const code = `${raw[0].toString(36)}${raw[1].toString(36)}`.toUpperCase().slice(0, 10);
    const { data, error } = await scoped.rpc("create_store_invite", {
      target_store_id: storeId, invite_token_hash: await hash(code), invite_role: role,
    });
    if (error) throw error;
    return json({ inviteId: data, code, expiresInHours: 24 }, 201);
  } catch (error) { return errorResponse(error); }
});
