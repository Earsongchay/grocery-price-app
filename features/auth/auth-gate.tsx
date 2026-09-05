"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, KeyRound, Languages, LoaderCircle, LockKeyhole, Store } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";
import { StoreSessionProvider, type StoreRole, type StoreSession } from "./store-session";
import { useLanguage } from "@/features/i18n/language";

const demoSession: StoreSession = {
  storeId: "demo-store", storeName: "Mom's Grocery", role: "OWNER",
  userId: "demo-user", displayName: "You", demo: true,
};

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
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

  if (loading) return <div className="app-loading"><LoaderCircle className="spinner" size={30} /><span>{t("openingStore")}</span></div>;
  if (configured && !session) return <SignIn />;
  if (configured && session && !store) return <StoreSetup session={session} onComplete={() => loadStore(session)} />;
  return <StoreSessionProvider value={store ?? demoSession}>{children}</StoreSessionProvider>;
}

function SignIn() {
  const supabase = getSupabaseClient();
  const { language, toggleLanguage, t } = useLanguage();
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
    else if (mode === "signup" && !result.data.session) setError(t("checkEmail"));
    setBusy(false);
  };
  return (
    <main className="screen auth-screen">
      <button className="language-switch" onClick={toggleLanguage}><Languages size={16} />{language === "en" ? "ខ្មែរ" : "EN"}</button>
      <section className="auth-brand"><div><Store size={30} /></div><p>PRICE POCKET</p><h1>{t("shopPrices")}<br /><em>{t("alwaysWithYou")}</em></h1></section>
      <section className="auth-card">
        <h2>{mode === "signin" ? t("welcomeBack") : t("createAccount")}</h2>
        <p>{mode === "signin" ? t("signInHelp") : t("signUpHelp")}</p>
        <label><span>{t("email")}</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label><span>{t("password")}</span><input type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t("passwordPlaceholder")} /></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-action" disabled={busy || !email || password.length < 8} onClick={submit}>{busy ? <LoaderCircle className="spinner" size={18} /> : <LockKeyhole size={18} />}{mode === "signin" ? t("signIn") : t("createAccount")}</button>
        <button className="auth-switch" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); }}>{mode === "signin" ? t("newHere") : t("haveAccount")}</button>
      </section>
    </main>
  );
}

function StoreSetup({ session, onComplete }: { session: Session; onComplete: () => Promise<void> }) {
  const supabase = getSupabaseClient();
  const { language, toggleLanguage, t } = useLanguage();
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
      <button className="language-switch language-switch--dark" onClick={toggleLanguage}><Languages size={16} />{language === "en" ? "ខ្មែរ" : "EN"}</button>
      <section className="setup-header"><div><Store size={28} /></div><p>{t("signedInAs", { email: session.user.email ?? "" })}</p><h1>{t("connectStore")}</h1><span>{t("connectHelp")}</span></section>
      {mode === "choose" && <section className="setup-options">
        <button onClick={() => setMode("create")}><Store size={23} /><span><strong>{t("createStore")}</strong><small>{t("createStoreHelp")}</small></span><ArrowRight size={20} /></button>
        <button onClick={() => setMode("join")}><KeyRound size={23} /><span><strong>{t("joinCode")}</strong><small>{t("joinCodeHelp")}</small></span><ArrowRight size={20} /></button>
      </section>}
      {mode === "create" && <section className="auth-card setup-card"><h2>{t("createStore")}</h2><label><span>{t("yourName")}</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder={t("mom")} /></label><label><span>{t("storeName")}</span><input value={storeName} onChange={(event) => setStoreName(event.target.value)} /></label>{error && <p className="form-error">{error}</p>}<button className="primary-action" disabled={busy || !displayName.trim() || !storeName.trim()} onClick={() => invoke("bootstrap-store", { displayName, storeName })}>{t("createStore")}</button><button className="auth-switch" onClick={() => setMode("choose")}>{t("goBack")}</button></section>}
      {mode === "join" && <section className="auth-card setup-card"><h2>{t("joinStore")}</h2><p>{t("joinHelp")}</p><label><span>{t("invitationCode")}</span><input className="invite-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="AB12CD34" /></label>{error && <p className="form-error">{error}</p>}<button className="primary-action" disabled={busy || code.length < 6} onClick={() => invoke("accept-store-invite", { code })}>{t("joinStore")}</button><button className="auth-switch" onClick={() => setMode("choose")}>{t("goBack")}</button></section>}
    </main>
  );
}
