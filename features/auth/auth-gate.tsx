"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, KeyRound, LoaderCircle, LockKeyhole, Store } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";
import { StoreSessionProvider, type StoreRole, type StoreSession } from "./store-session";

const demoSession: StoreSession = {
  storeId: "demo-store", storeName: "Mom's Grocery", role: "OWNER",
  userId: "demo-user", displayName: "You", demo: true,
};

export function AuthGate({ children }: { children: React.ReactNode }) {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [store, setStore] = useState<StoreSession | null>(configured ? null : demoSession);
  const [loading, setLoading] = useState(configured);

  const loadStore = useCallback(async (activeSession: Session) => {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("store_members")
      .select("store_id,role,stores(name)")
      .eq("user_id", activeSession.user.id)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data) { setStore(null); return; }
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("user_id", activeSession.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    const storeRelation = data.stores as unknown as { name: string } | null;
    setStore({
      storeId: data.store_id,
      storeName: storeRelation?.name ?? "My Grocery",
      role: data.role as StoreRole,
      userId: activeSession.user.id,
      displayName: profile?.display_name ?? activeSession.user.email ?? "Member",
      demo: false,
    });
  }, []);

  useEffect(() => {
    if (!configured) return;
    const supabase = getSupabaseClient();
    void supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await loadStore(data.session).catch(() => setStore(null));
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession) void loadStore(nextSession);
      else setStore(null);
    });
    return () => listener.subscription.unsubscribe();
  }, [configured, loadStore]);

  if (loading) return <div className="app-loading"><LoaderCircle className="spinner" size={30} /><span>Opening your store…</span></div>;
  if (configured && !session) return <SignIn />;
  if (configured && session && !store) return <StoreSetup session={session} onComplete={() => loadStore(session)} />;
  return <StoreSessionProvider value={store ?? demoSession}>{children}</StoreSessionProvider>;
}

function SignIn() {
  const supabase = getSupabaseClient();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true); setError("");
    const result = mode === "signin"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password });
    if (result.error) setError(result.error.message);
    else if (mode === "signup" && !result.data.session) setError("Check your email to confirm your account, then sign in.");
    setBusy(false);
  };
  return (
    <main className="screen auth-screen">
      <section className="auth-brand"><div><Store size={30} /></div><p>PRICE POCKET</p><h1>Your shop prices,<br /><em>always with you.</em></h1></section>
      <section className="auth-card">
        <h2>{mode === "signin" ? "Welcome back" : "Create your account"}</h2>
        <p>{mode === "signin" ? "Sign in to open your shared store." : "Use a different account on each phone."}</p>
        <label><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label><span>Password</span><input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-action" disabled={busy || !email || password.length < 8} onClick={submit}>{busy ? <LoaderCircle className="spinner" size={18} /> : <LockKeyhole size={18} />}{mode === "signin" ? "Sign in" : "Create account"}</button>
        <button className="auth-switch" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>{mode === "signin" ? "New here? Create account" : "Already have an account? Sign in"}</button>
      </section>
    </main>
  );
}

function StoreSetup({ session, onComplete }: { session: Session; onComplete: () => Promise<void> }) {
  const supabase = getSupabaseClient();
  const [mode, setMode] = useState<"choose" | "create" | "join">("choose");
  const [storeName, setStoreName] = useState("Mom's Grocery");
  const [displayName, setDisplayName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const invoke = async (functionName: string, body: object) => {
    setBusy(true); setError("");
    try {
      const { error: invokeError } = await supabase.functions.invoke(functionName, { body });
      if (invokeError) {
        const context = await invokeError.context?.json?.().catch(() => null) as { error?: string } | null;
        setError(context?.error ?? invokeError.message);
      } else {
        await onComplete();
      }
    } catch (invokeError) {
      setError(invokeError instanceof Error ? invokeError.message : "Could not connect the store");
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="screen setup-screen">
      <section className="setup-header"><div><Store size={28} /></div><p>Signed in as {session.user.email}</p><h1>Connect your store</h1><span>Create the catalog or join the one already on your other phone.</span></section>
      {mode === "choose" && <section className="setup-options">
        <button onClick={() => setMode("create")}><Store size={23} /><span><strong>Create the store</strong><small>Use this on your mom&apos;s phone first</small></span><ArrowRight size={20} /></button>
        <button onClick={() => setMode("join")}><KeyRound size={23} /><span><strong>Join with a code</strong><small>Connect your second phone</small></span><ArrowRight size={20} /></button>
      </section>}
      {mode === "create" && <section className="auth-card setup-card"><h2>Create store</h2><label><span>Your name</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Mom" /></label><label><span>Store name</span><input value={storeName} onChange={(event) => setStoreName(event.target.value)} /></label>{error && <p className="form-error">{error}</p>}<button className="primary-action" disabled={busy || !displayName.trim() || !storeName.trim()} onClick={() => invoke("bootstrap-store", { displayName, storeName })}>Create store</button><button className="auth-switch" onClick={() => setMode("choose")}>Go back</button></section>}
      {mode === "join" && <section className="auth-card setup-card"><h2>Join store</h2><p>Enter the invitation code shown on the owner&apos;s phone.</p><label><span>Invitation code</span><input className="invite-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="AB12CD34" /></label>{error && <p className="form-error">{error}</p>}<button className="primary-action" disabled={busy || code.length < 6} onClick={() => invoke("accept-store-invite", { code })}>Join store</button><button className="auth-switch" onClick={() => setMode("choose")}>Go back</button></section>}
    </main>
  );
}
