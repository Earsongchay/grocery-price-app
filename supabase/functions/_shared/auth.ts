import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2";

interface RequestContext {
  user: User;
  scoped: SupabaseClient;
  admin: SupabaseClient;
}

export async function requireUser(req: Request): Promise<RequestContext> {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) throw new Error("Authentication required");
  const url = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY");
  const secretKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishableKey || !secretKey) throw new Error("Service configuration error");
  const scoped = createClient(url, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await scoped.auth.getUser(authorization.slice(7));
  if (error || !data.user) throw new Error("Authentication required");
  const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return { user: data.user, scoped, admin };
}

export async function requireProductRole(
  context: RequestContext,
  productId: string,
  allowedRoles: Array<"OWNER" | "EDITOR" | "VIEWER">,
) {
  const { data: product, error: productError } = await context.scoped
    .from("products").select("id,store_id").eq("id", productId).single();
  if (productError || !product) throw new Error("Product not found or permission denied");
  const { data: membership, error: memberError } = await context.scoped
    .from("store_members").select("role").eq("store_id", product.store_id).eq("user_id", context.user.id).single();
  if (memberError || !membership || !allowedRoles.includes(membership.role)) throw new Error("Store role does not permit this action");
  return { product, role: membership.role };
}
