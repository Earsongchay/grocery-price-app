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
  Images,
  Languages,
  LogOut,
  MoreHorizontal,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Store,
  Trash2,
  UserPlus,
  Wifi,
  X,
} from "lucide-react";
import { ProductStoreProvider, useProducts } from "@/features/products/product-store";
import { AuthGate } from "@/features/auth/auth-gate";
import { categoryDraftSchema, productDraftSchema } from "@/features/products/product-schema";
import { formatKhr, normalizeProductName, type Category, type Product, type ProductDraft } from "@/features/products/types";
import { scanBarcode } from "@/features/scanner/barcode-scanner";
import { useStoreSession } from "@/features/auth/store-session";
import { getSupabaseClient, isSupabaseConfigured } from "@/infrastructure/supabase/client";
import { shareProductCsv } from "@/features/backup/export";
import { prepareProductImage, type PreparedImage } from "@/features/photos/image-processor";
import { useProductPhoto } from "@/features/photos/use-product-photo";
import { uploadProductPhoto } from "@/features/photos/upload-photo";
import { LanguageProvider, useLanguage } from "@/features/i18n/language";

type Screen = { name: "home" } | { name: "detail"; productId: string } | { name: "form"; productId?: string; barcode?: string; categoryId?: string } | { name: "scanner"; error?: string } | { name: "history"; productId: string } | { name: "settings" } | { name: "categories" } | { name: "category"; categoryId: string };

const categoryEmoji: Record<string, string> = {
  Drinks: "🥤",
  Noodles: "🍜",
  Dairy: "🥛",
  Snacks: "🍪",
};

const categoryLabel = (category: Category | undefined, language: "en" | "km") =>
  category ? (language === "km" ? category.nameKm : category.nameEn) : undefined;

const screenForBarcode = (products: Product[], barcode: string): Screen => {
  const match = products.find((product) => product.barcode === barcode && product.status === "ACTIVE");
  return match ? { name: "detail", productId: match.id } : { name: "form", barcode };
};

const productToDraft =(product: Product): ProductDraft => ({
  name: product.name, priceKhr: product.priceKhr, barcode: product.barcode ?? "",
  itemCode: product.itemCode ?? "", categoryId: product.categoryId ?? "",
});

function ProductThumb({ product, large = false, refreshKey = 0, photoOverride }: { product: Product; large?: boolean; refreshKey?: number; photoOverride?: string }) {
  const { categories } = useProducts();
  const category = categories.find((item) => item.id === product.categoryId);
  const loadedPhoto = useProductPhoto(product.id, product.photoSha256, refreshKey);
  const remotePhoto = photoOverride ?? loadedPhoto;
  return (
    <div className={large ? "product-art product-art--large" : "product-art"} style={{ "--art-color": product.photoColor ?? "#4f8064" } as React.CSSProperties}>
      {remotePhoto ? <Image src={remotePhoto} alt="" fill unoptimized /> : <><span>{categoryEmoji[category?.nameEn ?? ""] ?? "🛍️"}</span><small>{product.name.split(" ")[0]}</small></>}
    </div>
  );
}

function Home({ navigate }: { navigate: (screen: Screen) => void }) {
  const { products, categories, refresh, refreshing } = useProducts();
  const { t, language } = useLanguage();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);
  const refreshAll = async () => { await refresh(); setPhotoRefreshKey((current) => current + 1); };
  const [scanning, setScanning] = useState(false);
  const scanNow = async () => {
    setScanning(true);
    try {
      const value = await scanBarcode({ pointMessage: t("pointBarcode"), cancelLabel: t("cancel") });
      if (value) navigate(screenForBarcode(products, value));
    } catch (scanError) {
      navigate({ name: "scanner", error: scanError instanceof Error ? scanError.message : t("couldNotScan") });
    } finally { setScanning(false); }
  };
  const filtered = useMemo(() => {
    const normalized = normalizeProductName(query);
    return products
      .filter((product) => product.status === "ACTIVE")
      .filter((product) => category === "All" || product.categoryId === category)
      .filter((product) => !normalized || product.normalizedName.includes(normalized) || product.barcode?.includes(normalized) || product.itemCode?.toLowerCase().includes(normalized));
  }, [products, query, category]);

  return (
    <main className="screen home-screen">
      <header className="topbar">
        <div className="store-mark"><Store size={19} strokeWidth={2.2} /></div>
        <div className="topbar-copy"><span>{t("yourStore")}</span><strong>Mom&apos;s Grocery</strong></div>
        <button className="icon-button" onClick={() => navigate({ name: "settings" })} aria-label="More options"><MoreHorizontal size={22} /></button>
      </header>

      <section className="hero-copy">
        <p className="eyebrow">{t("goodMorning")}</p>
        <h1>{t("findPrice")}<br /><em>{t("rightAway")}</em></h1>
      </section>

      <div className="search-row">
        <label className="search-box">
          <Search size={20} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPlaceholder")} />
          {query && <button onClick={() => setQuery("")} aria-label={t("clearSearch")}><X size={17} /></button>}
        </label>
        <button className="scan-button" disabled={scanning} onClick={() => void scanNow()} aria-label={t("scanBarcode")}>{scanning ? <RefreshCw className="spinner" size={22} /> : <Barcode size={24} />}</button>
      </div>

      <button className="sync-pill" disabled={refreshing} onClick={() => void refreshAll()}><span className="sync-dot" /><Wifi size={13} /><span>{refreshing ? t("refreshing") : t("refresh")}</span><RefreshCw className={refreshing ? "spinner" : ""} size={12} /></button>

      <section className="category-section">
        <div className="section-heading"><h2>{t("categories")}</h2><button onClick={() => navigate({ name: "categories" })}><SlidersHorizontal size={15} /> {t("manage")}</button></div>
        <div className="category-scroll">
          <button className={category === "All" ? "category-chip active" : "category-chip"} onClick={() => setCategory("All")}><span>✦</span>{t("all")}</button>
          {categories.map((item) => <button key={item.id} className={category === item.id ? "category-chip active" : "category-chip"} onClick={() => setCategory(item.id)}><span>{categoryEmoji[item.nameEn] ?? "🛍️"}</span>{categoryLabel(item, language)}</button>)}
        </div>
      </section>

      <section className="products-section">
        <div className="section-heading"><div><h2>{query ? t("searchResults") : t("products")}</h2><p>{t("items", { count: filtered.length })}</p></div><button onClick={() => navigate({ name: "form" })}><Plus size={16} /> {t("add")}</button></div>
        <div className="product-list">
          {filtered.map((product) => (
            <button className="product-row" key={product.id} onClick={() => navigate({ name: "detail", productId: product.id })}>
              <ProductThumb product={product} refreshKey={photoRefreshKey} />
              <span className="product-copy"><strong>{product.name}</strong><small>{product.itemCode ?? product.barcode ?? t("noItemCode")} · {categoryLabel(categories.find((item) => item.id === product.categoryId), language) ?? t("uncategorized")}</small></span>
              <span className="product-price">{formatKhr(product.priceKhr)}</span>
              <ChevronRight size={18} className="chevron" />
            </button>
          ))}
          {!filtered.length && (
            <div className="empty-state"><Search size={28} /><strong>{t("noProducts")}</strong><p>{t("noProductsHelp")}</p></div>
          )}
        </div>
      </section>

      <button className="floating-add" onClick={() => navigate({ name: "form" })}><Plus size={24} /> {t("addProduct")}</button>
    </main>
  );
}

function Detail({ product, navigate }: { product: Product; navigate: (screen: Screen) => void }) {
  const { categories, refresh, refreshing, saveProduct, setProductPhoto } = useProducts();
  const store = useStoreSession();
  const { t, language } = useLanguage();
  const canEdit = store.role !== "VIEWER";
  const [photoRefreshKey, setPhotoRefreshKey] = useState(0);
  const [photoPreview, setPhotoPreview] = useState<string>();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const [price, setPrice] = useState(String(product.priceKhr));
  const [savingPrice, setSavingPrice] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const refreshDetail = async () => { await refresh(); setPhotoRefreshKey((current) => current + 1); };
  const category = categories.find((item) => item.id === product.categoryId);
  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);
  const changePhoto = async (file?: File) => {
    if (!file) return;
    setUploadingPhoto(true); setError(""); setNotice("");
    try {
      const prepared = await prepareProductImage(file);
      setPhotoPreview(URL.createObjectURL(prepared.blob));
      if (!store.demo && isSupabaseConfigured()) {
        if (product.syncState !== "SYNCED") throw new Error(t("productSyncWaiting"));
        const uploaded = await uploadProductPhoto(product.id, prepared);
        setProductPhoto(product.id, uploaded.sha256, uploaded.version);
      }
      setNotice(t("photoUpdated"));
    } catch (photoError) {
      setPhotoPreview(undefined);
      setError(photoError instanceof Error ? photoError.message : t("couldNotPreparePhoto"));
    } finally { setUploadingPhoto(false); }
  };
  const startPriceEdit = () => { setPrice(String(product.priceKhr)); setEditingPrice(true); setError(""); setNotice(""); };
  const savePrice = async () => {
    const parsed = productDraftSchema.safeParse({ ...productToDraft(product), priceKhr: Number(price) });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? t("checkProduct")); return; }
    if (parsed.data.priceKhr === product.priceKhr) { setEditingPrice(false); return; }
    setSavingPrice(true); setError("");
    try {
      await saveProduct(parsed.data, product.id);
      setEditingPrice(false); setNotice(t("priceUpdated"));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("checkProduct"));
    } finally { setSavingPrice(false); }
  };
  return (
    <main className="screen detail-screen">
      <header className="subbar">
        <button className="icon-button" onClick={() => navigate({ name: "home" })}><ArrowLeft size={22} /></button>
        <span>{t("productDetails")}</span>
        <div className="subbar-actions"><button className="icon-button" disabled={refreshing} onClick={() => void refreshDetail()} aria-label={t("refresh")}><RefreshCw className={refreshing ? "spinner" : ""} size={18} /></button><button className="text-button" onClick={() => navigate({ name: "form", productId: product.id })}>{t("edit")}</button></div>
      </header>
      <section className="detail-hero">
        {canEdit ? (
          <label className={uploadingPhoto ? "detail-photo is-busy" : "detail-photo"} aria-label={t("changePhoto")}>
            <ProductThumb product={product} large refreshKey={photoRefreshKey} photoOverride={photoPreview} />
            <span className="detail-photo-badge">{uploadingPhoto ? <RefreshCw className="spinner" size={16} /> : <Camera size={16} />}</span>
            <input type="file" accept="image/*" disabled={uploadingPhoto} onChange={(event) => { void changePhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} />
          </label>
        ) : <ProductThumb product={product} large refreshKey={photoRefreshKey} />}
        <p>{categoryLabel(category, language) ?? t("uncategorized")}</p>
        <h1>{product.name}</h1>
        {editingPrice ? (
          <div className="price-card price-card--editing">
            <span>{t("sellingPrice")}</span>
            <div className="price-edit"><input type="number" inputMode="numeric" autoFocus value={price} onChange={(event) => setPrice(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") void savePrice(); if (event.key === "Escape") setEditingPrice(false); }} /><b>៛</b></div>
            <div className="price-edit-actions">
              <button onClick={() => setEditingPrice(false)} disabled={savingPrice}><X size={16} /> {t("cancel")}</button>
              <button className="is-primary" onClick={() => void savePrice()} disabled={savingPrice}>{savingPrice ? <RefreshCw className="spinner" size={16} /> : <Check size={16} />} {t("save")}</button>
            </div>
          </div>
        ) : canEdit ? (
          <button className="price-card price-card--button" onClick={startPriceEdit}><span>{t("sellingPrice")}</span><strong>{formatKhr(product.priceKhr)}</strong><small><Pencil size={11} /> {t("tapToEditPrice")}</small></button>
        ) : (
          <div className="price-card"><span>{t("sellingPrice")}</span><strong>{formatKhr(product.priceKhr)}</strong><small>{t("perItem")}</small></div>
        )}
        {error && <p className="form-error">{error}</p>}
        {notice && !error && <p className="detail-notice"><Check size={14} /> {notice}</p>}
      </section>
      <section className="detail-facts">
        <div><span><Barcode size={17} /> {t("barcode")}</span><strong>{product.barcode ?? t("notAdded")}</strong></div>
        <div><span><PackagePlus size={17} /> {t("itemCode")}</span><strong>{product.itemCode ?? t("notAdded")}</strong></div>
        <button onClick={() => navigate({ name: "history", productId: product.id })}><span><Clock3 size={17} /> {t("priceHistory")}</span><strong>{t("viewChanges")} <ChevronRight size={17} /></strong></button>
      </section>
      <div className="updated-note"><Check size={16} /><span>{t("updatedBy", { date: new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(product.updatedAt)), name: product.updatedBy })}</span></div>
      <button className="primary-action" onClick={() => navigate({ name: "form", productId: product.id })}>{t("editProduct")}</button>
    </main>
  );
}

function ProductForm({ product, barcode, categoryId, navigate }: { product?: Product; barcode?: string; categoryId?: string; navigate: (screen: Screen) => void }) {
  const { categories, saveProduct, archiveProduct, setProductPhoto } = useProducts();
  const store = useStoreSession();
  const { t } = useLanguage();
  const existingPhoto = useProductPhoto(product?.id ?? "", product?.photoSha256);
  const [draft, setDraft] = useState<ProductDraft>({
    name: product?.name ?? "",
    priceKhr: product?.priceKhr ?? 0,
    barcode: product?.barcode ?? barcode ?? "",
    itemCode: product?.itemCode ?? "",
    categoryId: product?.categoryId ?? categoryId ?? "",
  });
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState<PreparedImage | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [scanningBarcode, setScanningBarcode] = useState(false);
  const [persistedId, setPersistedId] = useState(product?.id);
  const update = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const selectPhoto = async (file?: File) => {
    if (!file) return;
    try {
      const prepared = await prepareProductImage(file);
      setPhoto(prepared);
      if (photoPreview) URL.revokeObjectURL(photoPreview);
      setPhotoPreview(URL.createObjectURL(prepared.blob));
    } catch (photoError) { setError(photoError instanceof Error ? photoError.message : t("couldNotPreparePhoto")); }
  };
  const fillBarcodeFromScanner = async () => {
    setScanningBarcode(true);
    setError("");
    try {
      const scanned = await scanBarcode({ pointMessage: t("pointBarcode"), cancelLabel: t("cancel") });
      if (!scanned) {
        setError(t("noBarcode"));
        return;
      }
      update("barcode", scanned);
    } catch (scanError) {
      setError(scanError instanceof Error ? scanError.message : t("couldNotScan"));
    } finally {
      setScanningBarcode(false);
    }
  };
  const submit = async () => {
    const parsed = productDraftSchema.safeParse(draft);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? t("checkProduct")); return; }
    setSaving(true);
    const saved = await saveProduct(parsed.data, persistedId);
    setPersistedId(saved.id);
    if (photo && isSupabaseConfigured()) {
      if (saved.syncState !== "SYNCED") {
        setError(t("productSyncWaiting"));
        setSaving(false);
        return;
      }
      try {
        const uploaded = await uploadProductPhoto(saved.id, photo);
        setProductPhoto(saved.id, uploaded.sha256, uploaded.version);
      } catch (uploadError) {
        setError(t("photoWaiting", { error: uploadError instanceof Error ? uploadError.message : t("couldNotPreparePhoto") }));
        setSaving(false);
        return;
      }
    }
    setSaving(false);
    navigate({ name: "detail", productId: saved.id });
  };
  const remove = () => {
    if (!product || !window.confirm(t("deleteConfirm"))) return;
    archiveProduct(product.id);
    navigate({ name: "home" });
  };
  const shownPhoto = photoPreview || existingPhoto;

  return (
    <main className="screen form-screen">
      <header className="subbar">
        <button className="icon-button" onClick={() => navigate(product ? { name: "detail", productId: product.id } : { name: "home" })}><X size={22} /></button>
        <span>{product ? t("editProduct") : t("newProduct")}</span>
        <button className="text-button" onClick={submit}>{t("save")}</button>
      </header>
      <section className="photo-picker">
        <div className={shownPhoto ? "photo-preview has-preview" : "photo-preview"}>{shownPhoto ? <Image src={shownPhoto} alt={draft.name || t("newProduct")} fill unoptimized /> : <><Camera size={28} /><strong>{product ? t("changePhoto") : t("addPhoto")}</strong><span>{t("cameraOrGallery")}</span></>}</div>
        <div className="photo-actions">
          <label><Camera size={17} /><span>{t("takePhoto")}</span><input type="file" accept="image/*" capture="environment" onChange={(event) => { void selectPhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
          <label><Images size={17} /><span>{t("chooseGallery")}</span><input type="file" accept="image/*" onChange={(event) => { void selectPhoto(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
        </div>
      </section>
      <section className="form-card">
        <label><span>{t("productName")}</span><input autoFocus={!product} value={draft.name} onChange={(event) => update("name", event.target.value)} placeholder={t("productExample")} /></label>
        <label className="price-input"><span>{t("sellingPrice")}</span><div><input type="number" inputMode="numeric" value={draft.priceKhr || ""} onChange={(event) => update("priceKhr", Number(event.target.value))} placeholder="0" /><b>៛</b></div></label>
        <div className="form-grid">
          <label><span>{t("barcode")}</span><div className="input-action"><input value={draft.barcode} onChange={(event) => update("barcode", event.target.value)} placeholder={t("optional")} /><button type="button" disabled={scanningBarcode} onClick={() => void fillBarcodeFromScanner()} aria-label={t("scanBarcode")}>{scanningBarcode ? <RefreshCw className="spinner" size={18} /> : <Barcode size={18} />}</button></div></label>
          <label><span>{t("itemCode")}</span><input value={draft.itemCode} onChange={(event) => update("itemCode", event.target.value)} placeholder={t("optional")} /></label>
        </div>
        <label><span>{t("category")}</span><select value={draft.categoryId} onChange={(event) => update("categoryId", event.target.value)}><option value="">{t("uncategorized")}</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.nameEn} · {item.nameKm}</option>)}</select></label>
        {error && <p className="form-error">{error}</p>}
      </section>
      <button className="primary-action" disabled={saving} onClick={() => void submit()}>{saving ? <RefreshCw className="spinner" size={18} /> : <Check size={18} />} {saving ? t("saving") : t("saveProduct")}</button>
      {product && store.role !== "VIEWER" && <button className="danger-action" disabled={saving} onClick={remove}><Trash2 size={18} /> {t("deleteProduct")}</button>}
      <p className="offline-save-note">{t("offlineNote")}</p>
    </main>
  );
}

function Scanner({ initialError, navigate }: { initialError?: string; navigate: (screen: Screen) => void }) {
  const { products } = useProducts();
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const scan = async () => {
    setBusy(true); setError("");
    try {
      const value = await scanBarcode({ pointMessage: t("pointBarcode"), cancelLabel: t("cancel") });
      if (value) navigate(screenForBarcode(products, value));
    } catch (scanError) { setError(scanError instanceof Error ? scanError.message : t("couldNotScan")); }
    finally { setBusy(false); }
  };
  return (
    <main className="screen scanner-screen">
      <div className="scanner-noise" />
      <header className="scanner-bar"><button onClick={() => navigate({ name: "home" })}><X size={24} /></button><span>{t("scanBarcode")}</span><button className="torch">☀</button></header>
      <section className="scanner-copy"><h1>{t("pointBarcode")}</h1><p>{t("scanSteady")}</p></section>
      <div className="scan-frame"><i /><i /><i /><i /><div className="scan-line" /></div>
      <div className="scanner-bottom">
        {error && <p className="scanner-error">{error}</p>}
        <button className="demo-scan" disabled={busy} onClick={scan}><Barcode size={18} /> {busy ? t("openingCamera") : t("scanCamera")}</button>
        <button className="manual-code" onClick={() => navigate({ name: "form" })}>{t("enterManually")}</button>
      </div>
    </main>
  );
}

function PriceHistory({ product, navigate }: { product: Product; navigate: (screen: Screen) => void }) {
  const store = useStoreSession();
  const { t, language } = useLanguage();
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
    <header className="subbar"><button className="icon-button" onClick={() => navigate({ name: "detail", productId: product.id })}><ArrowLeft size={22} /></button><span>{t("priceHistory")}</span><i /></header>
    <section className="history-product"><ProductThumb product={product} /><div><span>{product.name}</span><strong>{formatKhr(product.priceKhr)}</strong></div></section>
    <section className="timeline">
      {rows.map((row) => <div className="timeline-row" key={row.id}><i /><div><span>{new Intl.DateTimeFormat(language === "km" ? "km-KH" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.date))}</span><p><del>{formatKhr(row.old)}</del><ChevronRight size={14} /><strong>{formatKhr(row.next)}</strong></p><small>{t("changedBy", { name: row.actor })}</small></div></div>)}
      <div className="timeline-row"><i className="muted" /><div><span>{t("productCreated")}</span><small>{t("firstPrice")}</small></div></div>
    </section>
  </main>;
}

function Categories({ navigate }: { navigate: (screen: Screen) => void }) {
  const { products, categories, saveCategory } = useProducts();
  const store = useStoreSession();
  const { t } = useLanguage();
  const [nameEn, setNameEn] = useState("");
  const [nameKm, setNameKm] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const submit = async () => {
    const parsed = categoryDraftSchema.safeParse({ nameEn, nameKm });
    if (!parsed.success) { setMessage(t("categoryRequired")); return; }
    setSaving(true); setMessage("");
    try {
      await saveCategory(parsed.data);
      setNameEn(""); setNameKm(""); setMessage(t("categorySaved"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("categoryRequired"));
    } finally { setSaving(false); }
  };
  return <main className="screen categories-screen">
    <header className="subbar"><button className="icon-button" onClick={() => navigate({ name: "home" })}><ArrowLeft size={22} /></button><span>{t("manageCategories")}</span><i /></header>
    {store.role !== "VIEWER" && <section className="form-card category-form">
      <h2>{t("addCategory")}</h2>
      <label><span>{t("categoryEnglish")}</span><input value={nameEn} onChange={(event) => setNameEn(event.target.value)} placeholder={t("categoryEnglishExample")} /></label>
      <label><span>{t("categoryKhmer")}</span><input lang="km" value={nameKm} onChange={(event) => setNameKm(event.target.value)} placeholder={t("categoryKhmerExample")} /></label>
      <button className="category-save" disabled={saving} onClick={() => void submit()}>{saving ? <RefreshCw className="spinner" size={17} /> : <Plus size={17} />}{saving ? t("saving") : t("saveCategory")}</button>
      {message && <p className="category-message">{message}</p>}
    </section>}
    <section className="category-list">
      {categories.map((category) => <button key={category.id} onClick={() => navigate({ name: "category", categoryId: category.id })}><span>{categoryEmoji[category.nameEn] ?? "🛍️"}</span><div><strong>{category.nameEn}</strong><small lang="km">{category.nameKm}</small></div><em>{t("items", { count: products.filter((product) => product.status === "ACTIVE" && product.categoryId === category.id).length })}</em><ChevronRight size={18} className="chevron" /></button>)}
      {!categories.length && <div className="empty-state"><strong>{t("noCategories")}</strong></div>}
    </section>
  </main>;
}

function CategoryDetail({ category, navigate }: { category: Category; navigate: (screen: Screen) => void }) {
  const { products, categories, saveProduct, updateCategory, deleteCategory } = useProducts();
  const store = useStoreSession();
  const { t, language } = useLanguage();
  const canEdit = store.role !== "VIEWER";
  const [nameEn, setNameEn] = useState(category.nameEn);
  const [nameKm, setNameKm] = useState(category.nameKm);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const active = products.filter((product) => product.status === "ACTIVE");
  const inCategory = active.filter((product) => product.categoryId === category.id);
  const candidates = useMemo(() => {
    const normalized = normalizeProductName(query);
    return products
      .filter((product) => product.status === "ACTIVE" && product.categoryId !== category.id)
      .filter((product) => !normalized || product.normalizedName.includes(normalized) || product.barcode?.includes(normalized) || product.itemCode?.toLowerCase().includes(normalized));
  }, [products, query, category.id]);
  const run = async (action: () => Promise<void>, success?: string) => {
    setBusy(true); setMessage("");
    try {
      await action();
      if (success) setMessage(success);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("checkProduct"));
    } finally { setBusy(false); }
  };
  const rename = () => {
    const parsed = categoryDraftSchema.safeParse({ nameEn, nameKm });
    if (!parsed.success) { setMessage(t("categoryRequired")); return; }
    void run(() => updateCategory(category.id, parsed.data), t("categoryUpdated"));
  };
  const assign = (product: Product, categoryId: string) => saveProduct({ ...productToDraft(product), categoryId }, product.id);
  const addSelected = () => void run(async () => {
    for (const product of candidates.filter((item) => selected.includes(item.id))) await assign(product, category.id);
    setSelected([]); setPicking(false); setQuery("");
  });
  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const remove = () => {
    if (!window.confirm(t("deleteCategoryConfirm", { count: inCategory.length }))) return;
    void run(async () => { await deleteCategory(category.id); navigate({ name: "categories" }); });
  };
  return <main className="screen categories-screen">
    <header className="subbar"><button className="icon-button" onClick={() => navigate({ name: "categories" })}><ArrowLeft size={22} /></button><span>{categoryLabel(category, language)}</span><i /></header>
    {canEdit && <section className="form-card category-form">
      <h2>{t("editCategory")}</h2>
      <label><span>{t("categoryEnglish")}</span><input value={nameEn} onChange={(event) => setNameEn(event.target.value)} placeholder={t("categoryEnglishExample")} /></label>
      <label><span>{t("categoryKhmer")}</span><input lang="km" value={nameKm} onChange={(event) => setNameKm(event.target.value)} placeholder={t("categoryKhmerExample")} /></label>
      <button className="category-save" disabled={busy} onClick={rename}>{busy ? <RefreshCw className="spinner" size={17} /> : <Check size={17} />}{busy ? t("saving") : t("saveChanges")}</button>
      {message && !picking && <p className="category-message">{message}</p>}
    </section>}
    <section className="products-section">
      <div className="section-heading"><div><h2>{t("productsInCategory")}</h2><p>{t("items", { count: inCategory.length })}</p></div>{canEdit && <button onClick={() => setPicking(!picking)}>{picking ? <X size={16} /> : <Plus size={16} />} {picking ? t("cancel") : t("addProducts")}</button>}</div>
      {picking && <div className="category-picker">
        <label className="search-box"><Search size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("searchPlaceholder")} /></label>
        <div className="category-picker-list">
          {candidates.map((product) => <label key={product.id}><input type="checkbox" checked={selected.includes(product.id)} onChange={() => toggle(product.id)} /><span><strong>{product.name}</strong><small>{categoryLabel(categories.find((item) => item.id === product.categoryId), language) ?? t("uncategorized")} · {formatKhr(product.priceKhr)}</small></span></label>)}
          {!candidates.length && <p className="category-picker-empty">{query ? t("noProducts") : t("allProductsInCategory")}</p>}
        </div>
        <button className="category-save" disabled={busy || !selected.length} onClick={addSelected}>{busy ? <RefreshCw className="spinner" size={17} /> : <Check size={17} />}{t("addSelected", { count: selected.length })}</button>
        {message && <p className="category-message">{message}</p>}
      </div>}
      <div className="product-list">
        {inCategory.map((product) => (
          <div className="category-product" key={product.id}>
            <button className="product-row" onClick={() => navigate({ name: "detail", productId: product.id })}>
              <ProductThumb product={product} />
              <span className="product-copy"><strong>{product.name}</strong><small>{product.itemCode ?? product.barcode ?? t("noItemCode")}</small></span>
              <span className="product-price">{formatKhr(product.priceKhr)}</span>
            </button>
            {canEdit && <button className="category-product-remove" disabled={busy} onClick={() => void run(async () => { await assign(product, ""); })} aria-label={t("removeFromCategory")} title={t("removeFromCategory")}><X size={16} /></button>}
          </div>
        ))}
        {!inCategory.length && <div className="empty-state"><PackagePlus size={28} /><strong>{t("noProductsInCategory")}</strong></div>}
      </div>
    </section>
    {canEdit && <button className="primary-action" onClick={() => navigate({ name: "form", categoryId: category.id })}><Plus size={18} /> {t("newProductInCategory")}</button>}
    {canEdit && <button className="danger-action" disabled={busy} onClick={remove}><Trash2 size={18} /> {t("deleteCategory")}</button>}
  </main>;
}

function Settings({ navigate }: { navigate: (screen: Screen) => void }) {
  const store = useStoreSession();
  const { products } = useProducts();
  const { language, toggleLanguage, t } = useLanguage();
  const [inviteCode, setInviteCode] = useState("");
  const [message, setMessage] = useState("");
  const createInvite = async () => {
    if (store.demo || !isSupabaseConfigured()) { setInviteCode("DEMO24HRS"); return; }
    const { data, error } = await getSupabaseClient().functions.invoke("create-store-invite", { body: { storeId: store.storeId, role: "VIEWER" } });
    if (error) setMessage(error.message); else setInviteCode(data.code);
  };
  const signOut = async () => { if (isSupabaseConfigured()) await getSupabaseClient().auth.signOut(); };
  return <main className="screen settings-screen">
    <header className="subbar"><button className="icon-button" onClick={() => navigate({ name: "home" })}><ArrowLeft size={22} /></button><span>{t("storeSettings")}</span><i /></header>
    <section className="settings-store"><div className="store-mark"><Store size={22} /></div><div><strong>{store.storeName}</strong><span>{t("productCount", { role: store.role.toLowerCase(), count: products.filter((p) => p.status === "ACTIVE").length })}</span></div></section>
    <section className="settings-group"><h2>{t("shareBackup")}</h2>
      {store.role === "OWNER" && <button onClick={createInvite}><UserPlus size={20} /><span><strong>{t("invitePhone")}</strong><small>{t("inviteHelp")}</small></span><ChevronRight size={18} /></button>}
      {inviteCode && <div className="invite-code"><span>{t("invitationCode")}</span><strong>{inviteCode}</strong><small>{t("invitationHelp")}</small></div>}
      <button onClick={() => void shareProductCsv(products)}><Download size={20} /><span><strong>{t("exportCsv")}</strong><small>{t("exportHelp")}</small></span><ChevronRight size={18} /></button>
    </section>
    <section className="settings-group"><h2>{t("language")}</h2><button onClick={toggleLanguage}><Languages size={20} /><span><strong>{language === "en" ? "ភាសាខ្មែរ" : "English"}</strong><small>{t("languageHelp")}</small></span><ChevronRight size={18} /></button></section>
    <section className="settings-group"><h2>{t("account")}</h2><button onClick={() => void signOut()}><LogOut size={20} /><span><strong>{t("signOut")}</strong><small>{store.displayName}</small></span><ChevronRight size={18} /></button></section>
    {message && <p className="settings-message">{message}</p>}
    <p className="app-version">Price Pocket 0.1.0 · {store.demo ? t("previewData") : t("connected")}</p>
  </main>;
}

function GroceryApp() {
  const { products, categories, ready } = useProducts();
  const { t } = useLanguage();
  const [screen, setScreen] = useState<Screen>({ name: "home" });
  if (!ready) return <div className="app-loading"><Store size={32} /><span>{t("openingStore")}</span></div>;
  if (screen.name === "detail") {
    const product = products.find((item) => item.id === screen.productId);
    return product ? <Detail product={product} navigate={setScreen} /> : <Home navigate={setScreen} />;
  }
  if (screen.name === "form") return <ProductForm product={screen.productId ? products.find((item) => item.id === screen.productId) : undefined} barcode={screen.barcode} categoryId={screen.categoryId} navigate={setScreen} />;
  if (screen.name === "scanner") return <Scanner initialError={screen.error} navigate={setScreen} />;
  if (screen.name === "history") {
    const product = products.find((item) => item.id === screen.productId);
    return product ? <PriceHistory product={product} navigate={setScreen} /> : <Home navigate={setScreen} />;
  }
  if (screen.name === "settings") return <Settings navigate={setScreen} />;
  if (screen.name === "categories") return <Categories navigate={setScreen} />;
  if (screen.name === "category") {
    const category = categories.find((item) => item.id === screen.categoryId);
    return category ? <CategoryDetail key={category.id} category={category} navigate={setScreen} /> : <Categories navigate={setScreen} />;
  }
  return <Home navigate={setScreen} />;
}

export default function Page() {
  return <LanguageProvider><AuthGate><ProductStoreProvider><GroceryApp /></ProductStoreProvider></AuthGate></LanguageProvider>;
}
