"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Barcode,
  Camera,
  Check,
  ChevronRight,
  Clock3,
  Download,
  LogOut,
  MoreHorizontal,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Store,
  UserPlus,
  Wifi,
  X,
} from "lucide-react";
import { ProductStoreProvider, useProducts } from "@/features/products/product-store";
import { AuthGate } from "@/features/auth/auth-gate";
import { productDraftSchema } from "@/features/products/product-schema";
import { formatKhr, normalizeProductName, type Product, type ProductDraft } from "@/features/products/types";
import { scanBarcode } from "@/features/scanner/barcode-scanner";
import { useStoreSession } from "@/features/auth/store-session";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";
import { shareProductCsv } from "@/features/backup/export";
import { prepareProductImage, type PreparedImage } from "@/features/photos/image-processor";
import { useProductPhoto } from "@/features/photos/use-product-photo";

type Screen = { name: "home" } | { name: "detail"; productId: string } | { name: "form"; productId?: string; barcode?: string } | { name: "scanner" } | { name: "history"; productId: string } | { name: "settings" };

const categoryEmoji: Record<string, string> = {
  Drinks: "🥤",
  Noodles: "🍜",
  Dairy: "🥛",
  Snacks: "🍪",
};

function ProductThumb({ product, large = false }: { product: Product; large?: boolean }) {
  const remotePhoto = useProductPhoto(product.id, product.photoSha256);
  return (
    <div className={large ? "product-art product-art--large" : "product-art"} style={{ "--art-color": product.photoColor ?? "#4f8064" } as React.CSSProperties}>
      {remotePhoto ? <Image src={remotePhoto} alt="" fill unoptimized /> : <><span>{categoryEmoji[product.category ?? ""] ?? "🛍️"}</span><small>{product.name.split(" ")[0]}</small></>}
    </div>
  );
}

function Home({ navigate }: { navigate: (screen: Screen) => void }) {
  const { products } = useProducts();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const categories = ["All", ...Array.from(new Set(products.flatMap((product) => product.category ? [product.category] : [])))];
  const filtered = useMemo(() => {
    const normalized = normalizeProductName(query);
    return products
      .filter((product) => product.status === "ACTIVE")
      .filter((product) => category === "All" || product.category === category)
      .filter((product) => !normalized || product.normalizedName.includes(normalized) || product.barcode?.includes(normalized) || product.itemCode?.toLowerCase().includes(normalized));
  }, [products, query, category]);

  return (
    <main className="screen home-screen">
      <header className="topbar">
        <div className="store-mark"><Store size={19} strokeWidth={2.2} /></div>
        <div className="topbar-copy"><span>Your store</span><strong>Mom&apos;s Grocery</strong></div>
        <button className="icon-button" onClick={() => navigate({ name: "settings" })} aria-label="More options"><MoreHorizontal size={22} /></button>
      </header>

      <section className="hero-copy">
        <p className="eyebrow">GOOD MORNING</p>
        <h1>Find any price,<br /><em>right away.</em></h1>
      </section>

      <div className="search-row">
        <label className="search-box">
          <Search size={20} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, code or barcode" />
          {query && <button onClick={() => setQuery("")} aria-label="Clear search"><X size={17} /></button>}
        </label>
        <button className="scan-button" onClick={() => navigate({ name: "scanner" })} aria-label="Scan barcode"><Barcode size={24} /></button>
      </div>

      <div className="sync-pill"><span className="sync-dot" /><Wifi size={13} /><span>Synced just now</span><RefreshCw size={12} /></div>

      <section className="category-section">
        <div className="section-heading"><h2>Categories</h2><button><SlidersHorizontal size={15} /> Manage</button></div>
        <div className="category-scroll">
          {categories.map((item) => (
            <button key={item} className={category === item ? "category-chip active" : "category-chip"} onClick={() => setCategory(item)}>
              <span>{item === "All" ? "✦" : categoryEmoji[item] ?? "🛍️"}</span>{item}
            </button>
          ))}
        </div>
      </section>

      <section className="products-section">
        <div className="section-heading"><div><h2>{query ? "Search results" : "Products"}</h2><p>{filtered.length} items</p></div><button onClick={() => navigate({ name: "form" })}><Plus size={16} /> Add</button></div>
        <div className="product-list">
          {filtered.map((product) => (
            <button className="product-row" key={product.id} onClick={() => navigate({ name: "detail", productId: product.id })}>
              <ProductThumb product={product} />
              <span className="product-copy"><strong>{product.name}</strong><small>{product.itemCode ?? product.barcode ?? "No item code"} · {product.category ?? "Uncategorized"}</small></span>
              <span className="product-price">{formatKhr(product.priceKhr)}</span>
              <ChevronRight size={18} className="chevron" />
            </button>
          ))}
          {!filtered.length && (
            <div className="empty-state"><Search size={28} /><strong>No products found</strong><p>Try another name or scan the barcode.</p></div>
          )}
        </div>
      </section>

      <button className="floating-add" onClick={() => navigate({ name: "form" })}><Plus size={24} /> Add product</button>
    </main>
  );
}

function Detail({ product, navigate }: { product: Product; navigate: (screen: Screen) => void }) {
  return (
    <main className="screen detail-screen">
      <header className="subbar">
        <button className="icon-button" onClick={() => navigate({ name: "home" })}><ArrowLeft size={22} /></button>
        <span>Product details</span>
        <button className="text-button" onClick={() => navigate({ name: "form", productId: product.id })}>Edit</button>
      </header>
      <section className="detail-hero">
        <ProductThumb product={product} large />
        <p>{product.category ?? "Uncategorized"}</p>
        <h1>{product.name}</h1>
        <div className="price-card"><span>Selling price</span><strong>{formatKhr(product.priceKhr)}</strong><small>per item</small></div>
      </section>
      <section className="detail-facts">
        <div><span><Barcode size={17} /> Barcode</span><strong>{product.barcode ?? "Not added"}</strong></div>
        <div><span><PackagePlus size={17} /> Item code</span><strong>{product.itemCode ?? "Not added"}</strong></div>
        <button onClick={() => navigate({ name: "history", productId: product.id })}><span><Clock3 size={17} /> Price history</span><strong>View changes <ChevronRight size={17} /></strong></button>
      </section>
      <div className="updated-note"><Check size={16} /><span>Updated {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(product.updatedAt))} by {product.updatedBy}</span></div>
      <button className="primary-action" onClick={() => navigate({ name: "form", productId: product.id })}>Edit product</button>
    </main>
  );
}

function ProductForm({ product, barcode, navigate }: { product?: Product; barcode?: string; navigate: (screen: Screen) => void }) {
  const { saveProduct } = useProducts();
  const [draft, setDraft] = useState<ProductDraft>({
    name: product?.name ?? "",
    priceKhr: product?.priceKhr ?? 0,
    barcode: product?.barcode ?? barcode ?? "",
    itemCode: product?.itemCode ?? "",
    category: product?.category ?? "",
  });
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<PreparedImage | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [scanningBarcode, setScanningBarcode] = useState(false);
  const update = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const selectPhoto = async (file?: File) => {
    if (!file) return;
    try {
      const prepared = await prepareProductImage(file);
      setPhoto(prepared);
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(URL.createObjectURL(prepared.blob));
    } catch (photoError) { setError(photoError instanceof Error ? photoError.message : "Could not prepare photo"); }
  };
  const fillBarcodeFromScanner = async () => {
    setScanningBarcode(true);
    setError("");
    try {
      const scanned = await scanBarcode();
      if (!scanned) {
        setError("No barcode was detected. Try again or enter it manually.");
        return;
      }
      update("barcode", scanned);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : "Could not scan barcode");
    } finally {
      setScanningBarcode(false);
    }
  };
  const submit = async () => {
    const parsed = productDraftSchema.safeParse(draft);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the product information"); return; }
    setSaving(true);
    const saved = await saveProduct(parsed.data, product?.id);
    if (photo && isSupabaseConfigured()) {
      const form = new FormData();
      form.set("productId", saved.id); form.set("file", photo.blob, `${saved.id}.webp`);
      form.set("width", String(photo.width)); form.set("height", String(photo.height)); form.set("sha256", photo.sha256);
      const { error: uploadError } = await getSupabaseClient().functions.invoke("upload-product-photo", { body: form });
      if (uploadError) { setError(`Product saved, but photo is waiting: ${uploadError.message}`); setSaving(false); return; }
    }
    setSaving(false);
    navigate({ name: "detail", productId: product?.id ?? saved.id });
  };

  return (
    <main className="screen form-screen">
      <header className="subbar">
        <button className="icon-button" onClick={() => navigate(product ? { name: "detail", productId: product.id } : { name: "home" })}><X size={22} /></button>
        <span>{product ? "Edit product" : "New product"}</span>
        <button className="text-button" onClick={submit}>Save</button>
      </header>
      <section className="photo-picker"><label className={photoPreview ? "has-preview" : ""}>{photoPreview ? <Image src={photoPreview} alt="New product" fill unoptimized /> : <Camera size={28} />}<strong>{product ? "Change photo" : "Add a photo"}</strong><span>Camera or gallery</span><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(event) => void selectPhoto(event.target.files?.[0])} /></label></section>
      <section className="form-card">
        <label><span>Product name</span><input autoFocus={!product} value={draft.name} onChange={(event) => update("name", event.target.value)} placeholder="e.g. Coca-Cola 330ml" /></label>
        <label className="price-input"><span>Selling price</span><div><input type="number" inputMode="numeric" value={draft.priceKhr || ""} onChange={(event) => update("priceKhr", Number(event.target.value))} placeholder="0" /><b>៛</b></div></label>
        <div className="form-grid">
          <label><span>Barcode</span><div className="input-action"><input value={draft.barcode} onChange={(event) => update("barcode", event.target.value)} placeholder="Optional" /><button type="button" disabled={scanningBarcode} onClick={() => void fillBarcodeFromScanner()} aria-label="Scan barcode">{scanningBarcode ? <RefreshCw className="spinner" size={18} /> : <Barcode size={18} />}</button></div></label>
          <label><span>Item code</span><input value={draft.itemCode} onChange={(event) => update("itemCode", event.target.value)} placeholder="Optional" /></label>
        </div>
        <label><span>Category</span><select value={draft.category} onChange={(event) => update("category", event.target.value)}><option value="">Uncategorized</option><option>Drinks</option><option>Noodles</option><option>Dairy</option><option>Snacks</option><option>Household</option></select></label>
        {error && <p className="form-error">{error}</p>}
      </section>
      <button className="primary-action" disabled={saving} onClick={() => void submit()}>{saving ? <RefreshCw className="spinner" size={18} /> : <Check size={18} />} {saving ? "Saving…" : "Save product"}</button>
      <p className="offline-save-note">Changes are saved on this phone first and synced automatically.</p>
    </main>
  );
}

function Scanner({ navigate }: { navigate: (screen: Screen) => void }) {
  const { products } = useProducts();
  const example = products.find((product) => product.barcode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const scan = async () => {
    setBusy(true); setError("");
    try {
      const value = await scanBarcode();
      if (!value) { if (example) navigate({ name: "detail", productId: example.id }); return; }
      const match = products.find((product) => product.barcode === value && product.status === "ACTIVE");
      navigate(match ? { name: "detail", productId: match.id } : { name: "form", barcode: value });
    } catch (scanError) { setError(scanError instanceof Error ? scanError.message : "Could not scan barcode"); }
    finally { setBusy(false); }
  };
  return (
    <main className="screen scanner-screen">
      <div className="scanner-noise" />
      <header className="scanner-bar"><button onClick={() => navigate({ name: "home" })}><X size={24} /></button><span>Scan barcode</span><button className="torch">☀</button></header>
      <section className="scanner-copy"><h1>Point at the barcode</h1><p>Hold your phone steady. It scans automatically.</p></section>
      <div className="scan-frame"><i /><i /><i /><i /><div className="scan-line" /></div>
      <div className="scanner-bottom">
        {error && <p className="scanner-error">{error}</p>}
        <button className="demo-scan" disabled={busy} onClick={scan}><Barcode size={18} /> {busy ? "Opening camera…" : "Scan with camera"}</button>
        <button className="manual-code">Enter barcode manually</button>
      </div>
    </main>
  );
}

function PriceHistory({ product, navigate }: { product: Product; navigate: (screen: Screen) => void }) {
  const store = useStoreSession();
  const [rows, setRows] = useState([
    { id: "current", old: Math.max(0, product.priceKhr - 500), next: product.priceKhr, date: product.updatedAt, actor: product.updatedBy },
  ]);
  useEffect(() => {
    if (store.demo || !isSupabaseConfigured()) return;
    void getSupabaseClient().from("price_history").select("id,old_price_khr,new_price_khr,changed_at,changed_by").eq("product_id", product.id).order("changed_at", { ascending: false }).then(({ data }) => {
      if (data) setRows(data.map((row) => ({ id: row.id, old: row.old_price_khr, next: row.new_price_khr, date: row.changed_at, actor: "Store member" })));
    });
  }, [product.id, store.demo]);
  return <main className="screen history-screen">
    <header className="subbar"><button className="icon-button" onClick={() => navigate({ name: "detail", productId: product.id })}><ArrowLeft size={22} /></button><span>Price history</span><i /></header>
    <section className="history-product"><ProductThumb product={product} /><div><span>{product.name}</span><strong>{formatKhr(product.priceKhr)}</strong></div></section>
    <section className="timeline">
      {rows.map((row) => <div className="timeline-row" key={row.id}><i /><div><span>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.date))}</span><p><del>{formatKhr(row.old)}</del><ChevronRight size={14} /><strong>{formatKhr(row.next)}</strong></p><small>Changed by {row.actor}</small></div></div>)}
      <div className="timeline-row"><i className="muted" /><div><span>Product created</span><small>The first price was recorded here.</small></div></div>
    </section>
  </main>;
}

function Settings({ navigate }: { navigate: (screen: Screen) => void }) {
  const store = useStoreSession();
  const { products } = useProducts();
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const createInvite = async () => {
    if (store.demo || !isSupabaseConfigured()) { setInviteCode("DEMO24HRS"); return; }
    const { data, error } = await getSupabaseClient().functions.invoke("create-store-invite", { body: { storeId: store.storeId, role: "VIEWER" } });
    if (error) setMessage(error.message); else setInviteCode(data.code);
  };
  const signOut = async () => { if (isSupabaseConfigured()) await getSupabaseClient().auth.signOut(); };
  return <main className="screen settings-screen">
    <header className="subbar"><button className="icon-button" onClick={() => navigate({ name: "home" })}><ArrowLeft size={22} /></button><span>Store settings</span><i /></header>
    <section className="settings-store"><div className="store-mark"><Store size={22} /></div><div><strong>{store.storeName}</strong><span>{store.role.toLowerCase()} · {products.filter((p) => p.status === "ACTIVE").length} products</span></div></section>
    <section className="settings-group"><h2>Share & backup</h2>
      {store.role === "OWNER" && <button onClick={createInvite}><UserPlus size={20} /><span><strong>Invite your second phone</strong><small>Create a viewer code valid for 24 hours</small></span><ChevronRight size={18} /></button>}
      {inviteCode && <div className="invite-code"><span>Invitation code</span><strong>{inviteCode}</strong><small>Enter this after signing in on the other phone.</small></div>}
      <button onClick={() => void shareProductCsv(products)}><Download size={20} /><span><strong>Export product CSV</strong><small>Save or send a catalog backup</small></span><ChevronRight size={18} /></button>
    </section>
    <section className="settings-group"><h2>Account</h2><button onClick={() => void signOut()}><LogOut size={20} /><span><strong>Sign out</strong><small>{store.displayName}</small></span><ChevronRight size={18} /></button></section>
    {message && <p className="settings-message">{message}</p>}
    <p className="app-version">Price Pocket 0.1.0 · {store.demo ? "Preview data" : "Connected"}</p>
  </main>;
}

function GroceryApp() {
  const { products, ready } = useProducts();
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  if (!ready) return <div className="app-loading"><Store size={32} /><span>Opening your store…</span></div>;
  if (screen.name === "detail") {
    const product = products.find((item) => item.id === screen.productId);
    return product ? <Detail product={product} navigate={setScreen} /> : <Home navigate={setScreen} />;
  }
  if (screen.name === "form") return <ProductForm product={screen.productId ? products.find((item) => item.id === screen.productId) : undefined} barcode={screen.barcode} navigate={setScreen} />;
  if (screen.name === "scanner") return <Scanner navigate={setScreen} />;
  if (screen.name === "history") {
    const product = products.find((item) => item.id === screen.productId);
    return product ? <PriceHistory product={product} navigate={setScreen} /> : <Home navigate={setScreen} />;
  }
  if (screen.name === "settings") return <Settings navigate={setScreen} />;
  return <Home navigate={setScreen} />;
}

export default function Page() {
  return <AuthGate><ProductStoreProvider><GroceryApp /></ProductStoreProvider></AuthGate>;
}
