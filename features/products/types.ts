export type ProductStatus = "ACTIVE" | "ARCHIVED";

export interface Category {
  id: string;
  storeId: string;
  nameEn: string;
  nameKm: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  normalizedName: string;
  priceKhr: number;
  barcode?: string;
  itemCode?: string;
  categoryId?: string;
  photoUrl?: string;
  photoSha256?: string;
  photoVersion?: number;
  photoColor?: string;
  status: ProductStatus;
  version: number;
  updatedAt: string;
  updatedBy: string;
  syncState?: "SYNCED" | "PENDING" | "ERROR";
}

export interface ProductDraft {
  name: string;
  priceKhr: number;
  barcode?: string;
  itemCode?: string;
  categoryId?: string;
}

export const normalizeProductName = (value: string) =>
  value.trim().toLocaleLowerCase().replace(/\s+/g, " ");

export const formatKhr = (value: number) => `${new Intl.NumberFormat("en-US").format(value)}៛`;
