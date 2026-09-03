import { requireUser } from "../_shared/auth.ts";
import { corsHeaders, errorResponse, json } from "../_shared/http.ts";

const hash = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))),
  (byte) => byte.toString(16).padStart(2, "0")).join("");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { scoped } = await requireUser(req);
    const { code } = await req.json();
    if (!code?.trim()) return json({ error: "Invitation code is required" }, 422);
    const { data, error } = await scoped.rpc("accept_store_invite", { invite_token_hash: await hash(code.trim().toUpperCase()) });
    if (error) throw error;
    return json({ storeId: data });
  } catch (error) { return errorResponse(error); }
});
