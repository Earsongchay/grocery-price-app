"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Language = "en" | "km";

const messages = {
  en: {
    yourStore: "Your store", goodMorning: "GOOD MORNING", findPrice: "Find any price,", rightAway: "right away.",
    searchPlaceholder: "Search name, code or barcode", clearSearch: "Clear search", scanBarcode: "Scan barcode",
    synced: "Synced just now", categories: "Categories", manage: "Manage", all: "All", products: "Products",
    searchResults: "Search results", items: "{count} items", add: "Add", addProduct: "Add product", noItemCode: "No item code",
    uncategorized: "Uncategorized", noProducts: "No products found", noProductsHelp: "Try another name or scan the barcode.",
    productDetails: "Product details", edit: "Edit", sellingPrice: "Selling price", perItem: "per item", barcode: "Barcode",
    notAdded: "Not added", itemCode: "Item code", priceHistory: "Price history", viewChanges: "View changes",
    updatedBy: "Updated {date} by {name}", editProduct: "Edit product", newProduct: "New product", save: "Save",
    changePhoto: "Change photo", addPhoto: "Add a photo", takePhoto: "Take photo", chooseGallery: "Choose from gallery",
    productName: "Product name", productExample: "e.g. Coca-Cola 330ml", optional: "Optional", category: "Category",
    drinks: "Drinks", noodles: "Noodles", dairy: "Dairy", snacks: "Snacks", household: "Household",
    noBarcode: "No barcode was detected. Try again or enter it manually.", couldNotScan: "Could not scan barcode",
    couldNotPreparePhoto: "Could not prepare photo", checkProduct: "Check the product information", saving: "Saving…",
    saveProduct: "Save product", offlineNote: "Changes are saved on this phone first and synced automatically.",
    deleteProduct: "Delete product", deleteConfirm: "Delete this product? It will disappear from both phones.",
    photoWaiting: "Product saved, but the photo could not upload: {error}", productSyncWaiting: "Product is waiting to sync. Upload the photo again when online.",
    pointBarcode: "Point at the barcode", scanSteady: "Hold your phone steady. It scans automatically.", openingCamera: "Opening camera…",
    scanCamera: "Scan with camera", enterManually: "Enter barcode manually", cancel: "Cancel", changedBy: "Changed by {name}",
    productCreated: "Product created", firstPrice: "The first price was recorded here.", storeSettings: "Store settings",
    productCount: "{role} · {count} products", shareBackup: "Share & backup", invitePhone: "Invite your second phone",
    inviteHelp: "Create a viewer code valid for 24 hours", invitationCode: "Invitation code",
    invitationHelp: "Enter this after signing in on the other phone.", exportCsv: "Export product CSV", exportHelp: "Save or send a catalog backup",
    language: "Language", languageHelp: "English / ភាសាខ្មែរ", account: "Account", signOut: "Sign out", previewData: "Preview data",
    connected: "Connected", openingStore: "Opening your store…", welcomeBack: "Welcome back", createAccount: "Create your account",
    signInHelp: "Sign in to open your shared store.", signUpHelp: "Use a different account on each phone.", email: "Email",
    password: "Password", passwordPlaceholder: "At least 8 characters", signIn: "Sign in", newHere: "New here? Create account",
    haveAccount: "Already have an account? Sign in", shopPrices: "Your shop prices,", alwaysWithYou: "always with you.",
    connectStore: "Connect your store", connectHelp: "Create the catalog or join the one already on your other phone.",
    signedInAs: "Signed in as {email}", createStore: "Create the store", createStoreHelp: "Use this on your mom's phone first",
    joinCode: "Join with a code", joinCodeHelp: "Connect your second phone", yourName: "Your name", storeName: "Store name",
    mom: "Mom", goBack: "Go back", joinStore: "Join store", joinHelp: "Enter the invitation code shown on the owner's phone.",
    checkEmail: "Check your email to confirm your account, then sign in.", cameraOrGallery: "Camera or gallery",
    refresh: "Refresh", refreshing: "Refreshing…", manageCategories: "Manage categories", addCategory: "Add category",
    categoryEnglish: "English name", categoryKhmer: "Khmer name", categoryEnglishExample: "e.g. Drinks",
    categoryKhmerExample: "ឧ. ភេសជ្ជៈ", saveCategory: "Save category", noCategories: "No categories yet",
    categorySaved: "Category saved", categoryRequired: "Enter both English and Khmer names",
    editCategory: "Edit category", saveChanges: "Save changes", deleteCategory: "Delete category",
    deleteCategoryConfirm: "Delete this category? {count} products will become Uncategorized.", categoryUpdated: "Category updated",
    productsInCategory: "Products in this category", addProducts: "Add products", addSelected: "Add {count} selected",
    newProductInCategory: "New product in this category", removeFromCategory: "Remove from category",
    noProductsInCategory: "No products in this category yet", allProductsInCategory: "Every product is already in this category",
    tapToEditPrice: "Tap to change price", priceUpdated: "Price updated", photoUpdated: "Photo updated",
  },
  km: {
    yourStore: "ហាងរបស់អ្នក", goodMorning: "អរុណសួស្តី", findPrice: "រកតម្លៃទំនិញ", rightAway: "បានភ្លាមៗ។",
    searchPlaceholder: "ស្វែងរកឈ្មោះ លេខកូដ ឬបាកូដ", clearSearch: "លុបការស្វែងរក", scanBarcode: "ស្កេនបាកូដ",
    synced: "បានធ្វើសមកាលកម្ម", categories: "ប្រភេទទំនិញ", manage: "គ្រប់គ្រង", all: "ទាំងអស់", products: "ទំនិញ",
    searchResults: "លទ្ធផលស្វែងរក", items: "{count} មុខ", add: "បន្ថែម", addProduct: "បន្ថែមទំនិញ", noItemCode: "គ្មានលេខកូដ",
    uncategorized: "មិនទាន់មានប្រភេទ", noProducts: "រកមិនឃើញទំនិញ", noProductsHelp: "សាកឈ្មោះផ្សេង ឬស្កេនបាកូដ។",
    productDetails: "ព័ត៌មានទំនិញ", edit: "កែប្រែ", sellingPrice: "តម្លៃលក់", perItem: "ក្នុងមួយ", barcode: "បាកូដ",
    notAdded: "មិនទាន់បន្ថែម", itemCode: "លេខកូដទំនិញ", priceHistory: "ប្រវត្តិតម្លៃ", viewChanges: "មើលការផ្លាស់ប្តូរ",
    updatedBy: "បានកែ {date} ដោយ {name}", editProduct: "កែប្រែទំនិញ", newProduct: "ទំនិញថ្មី", save: "រក្សាទុក",
    changePhoto: "ប្តូររូបថត", addPhoto: "បន្ថែមរូបថត", takePhoto: "ថតរូប", chooseGallery: "ជ្រើសពីវិចិត្រសាល",
    productName: "ឈ្មោះទំនិញ", productExample: "ឧ. កូកាកូឡា 330ml", optional: "មិនចាំបាច់", category: "ប្រភេទ",
    drinks: "ភេសជ្ជៈ", noodles: "មី", dairy: "ទឹកដោះគោ", snacks: "អាហារសម្រន់", household: "សម្ភារៈផ្ទះ",
    noBarcode: "រកមិនឃើញបាកូដ។ សូមសាកម្តងទៀត ឬបញ្ចូលដោយដៃ។", couldNotScan: "មិនអាចស្កេនបាកូដបាន",
    couldNotPreparePhoto: "មិនអាចរៀបចំរូបថតបាន", checkProduct: "សូមពិនិត្យព័ត៌មានទំនិញ", saving: "កំពុងរក្សាទុក…",
    saveProduct: "រក្សាទុកទំនិញ", offlineNote: "ការផ្លាស់ប្តូរត្រូវបានរក្សាទុកក្នុងទូរស័ព្ទនេះ ហើយធ្វើសមកាលកម្មដោយស្វ័យប្រវត្តិ។",
    deleteProduct: "លុបទំនិញ", deleteConfirm: "លុបទំនិញនេះមែនទេ? វានឹងបាត់ពីទូរស័ព្ទទាំងពីរ។",
    photoWaiting: "បានរក្សាទុកទំនិញ ប៉ុន្តែមិនអាចផ្ទុករូបបាន៖ {error}", productSyncWaiting: "ទំនិញកំពុងរង់ចាំសមកាលកម្ម។ សូមផ្ទុករូបម្តងទៀតពេលមានអ៊ីនធឺណិត។",
    pointBarcode: "តម្រង់ទៅបាកូដ", scanSteady: "កាន់ទូរស័ព្ទឱ្យនឹង។ វានឹងស្កេនដោយស្វ័យប្រវត្តិ។", openingCamera: "កំពុងបើកកាមេរ៉ា…",
    scanCamera: "ស្កេនដោយកាមេរ៉ា", enterManually: "បញ្ចូលបាកូដដោយដៃ", cancel: "បោះបង់", changedBy: "កែដោយ {name}",
    productCreated: "បានបង្កើតទំនិញ", firstPrice: "តម្លៃដំបូងត្រូវបានកត់ត្រានៅទីនេះ។", storeSettings: "ការកំណត់ហាង",
    productCount: "{role} · ទំនិញ {count} មុខ", shareBackup: "ចែករំលែក និងបម្រុងទុក", invitePhone: "ភ្ជាប់ទូរស័ព្ទទីពីរ",
    inviteHelp: "បង្កើតកូដដែលមានសុពលភាព 24 ម៉ោង", invitationCode: "លេខកូដអញ្ជើញ",
    invitationHelp: "បញ្ចូលលេខនេះក្រោយចូលគណនីនៅទូរស័ព្ទមួយទៀត។", exportCsv: "នាំចេញ CSV", exportHelp: "រក្សាទុក ឬផ្ញើបញ្ជីទំនិញបម្រុង",
    language: "ភាសា", languageHelp: "ខ្មែរ / English", account: "គណនី", signOut: "ចាកចេញ", previewData: "ទិន្នន័យសាកល្បង",
    connected: "បានភ្ជាប់", openingStore: "កំពុងបើកហាង…", welcomeBack: "សូមស្វាគមន៍", createAccount: "បង្កើតគណនី",
    signInHelp: "ចូលគណនីដើម្បីបើកហាងរួម។", signUpHelp: "ប្រើគណនីផ្សេងគ្នានៅទូរស័ព្ទនីមួយៗ។", email: "អ៊ីមែល",
    password: "ពាក្យសម្ងាត់", passwordPlaceholder: "យ៉ាងតិច 8 តួ", signIn: "ចូលគណនី", newHere: "អ្នកថ្មី? បង្កើតគណនី",
    haveAccount: "មានគណនីហើយ? ចូលគណនី", shopPrices: "តម្លៃក្នុងហាង", alwaysWithYou: "នៅជាមួយអ្នកជានិច្ច។",
    connectStore: "ភ្ជាប់ហាងរបស់អ្នក", connectHelp: "បង្កើតបញ្ជីទំនិញ ឬភ្ជាប់ហាងពីទូរស័ព្ទមួយទៀត។",
    signedInAs: "បានចូលជា {email}", createStore: "បង្កើតហាង", createStoreHelp: "ប្រើនៅទូរស័ព្ទម៉ាក់មុន",
    joinCode: "ភ្ជាប់ដោយលេខកូដ", joinCodeHelp: "ភ្ជាប់ទូរស័ព្ទទីពីរ", yourName: "ឈ្មោះរបស់អ្នក", storeName: "ឈ្មោះហាង",
    mom: "ម៉ាក់", goBack: "ត្រឡប់ក្រោយ", joinStore: "ភ្ជាប់ហាង", joinHelp: "បញ្ចូលលេខកូដអញ្ជើញពីទូរស័ព្ទម្ចាស់ហាង។",
    checkEmail: "សូមពិនិត្យអ៊ីមែលដើម្បីបញ្ជាក់គណនី រួចចូលគណនី។", cameraOrGallery: "កាមេរ៉ា ឬវិចិត្រសាល",
    refresh: "ធ្វើឱ្យថ្មី", refreshing: "កំពុងធ្វើឱ្យថ្មី…", manageCategories: "គ្រប់គ្រងប្រភេទទំនិញ", addCategory: "បន្ថែមប្រភេទ",
    categoryEnglish: "ឈ្មោះជាអង់គ្លេស", categoryKhmer: "ឈ្មោះជាខ្មែរ", categoryEnglishExample: "ឧ. Drinks",
    categoryKhmerExample: "ឧ. ភេសជ្ជៈ", saveCategory: "រក្សាទុកប្រភេទ", noCategories: "មិនទាន់មានប្រភេទទំនិញ",
    categorySaved: "បានរក្សាទុកប្រភេទ", categoryRequired: "សូមបញ្ចូលឈ្មោះជាអង់គ្លេស និងខ្មែរ",
    editCategory: "កែប្រែប្រភេទ", saveChanges: "រក្សាទុកការកែប្រែ", deleteCategory: "លុបប្រភេទ",
    deleteCategoryConfirm: "លុបប្រភេទនេះមែនទេ? ទំនិញ {count} មុខនឹងក្លាយជាមិនទាន់មានប្រភេទ។", categoryUpdated: "បានកែប្រែប្រភេទ",
    productsInCategory: "ទំនិញក្នុងប្រភេទនេះ", addProducts: "បន្ថែមទំនិញ", addSelected: "បន្ថែម {count} មុខដែលបានជ្រើស",
    newProductInCategory: "ទំនិញថ្មីក្នុងប្រភេទនេះ", removeFromCategory: "ដកចេញពីប្រភេទ",
    noProductsInCategory: "មិនទាន់មានទំនិញក្នុងប្រភេទនេះ", allProductsInCategory: "ទំនិញទាំងអស់មានក្នុងប្រភេទនេះរួចហើយ",
    tapToEditPrice: "ចុចដើម្បីប្តូរតម្លៃ", priceUpdated: "បានប្តូរតម្លៃ", photoUpdated: "បានប្តូររូបថត",
  },
} as const;

export type MessageKey = keyof typeof messages.en;

interface LanguageValue {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageValue | null>(null);
const STORAGE_KEY = "price-pocket-language";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "en" || stored === "km") setLanguage(stored);
  }, []);
  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, language);
    document.documentElement.lang = language === "km" ? "km" : "en";
  }, [language]);
  const value = useMemo<LanguageValue>(() => ({
    language,
    setLanguage,
    toggleLanguage: () => setLanguage((current) => current === "en" ? "km" : "en"),
    t: (key, values) => Object.entries(values ?? {}).reduce(
      (text, [name, replacement]) => text.replaceAll(`{${name}}`, String(replacement)),
      messages[language][key] as string,
    ),
  }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider");
  return value;
}
