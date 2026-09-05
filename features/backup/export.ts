import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type { Product } from "@/features/products/types";

const csvCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;

export function productsToCsv(products: Product[]) {
  const rows = [["product_id", "name", "barcode", "item_code", "category_id", "price_khr", "status", "updated_at"]];
  for (const product of products) rows.push([
    product.id, product.name, product.barcode ?? "", product.itemCode ?? "", product.categoryId ?? "",
    String(product.priceKhr), product.status, product.updatedAt,
  ]);
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}

export async function shareProductCsv(products: Product[]) {
  const csv = productsToCsv(products);
  if (!Capacitor.isNativePlatform()) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = `grocery-products-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    return;
  }
  const fileName = `grocery-products-${new Date().toISOString().slice(0, 10)}.csv`;
  const result = await Filesystem.writeFile({ path: fileName, data: btoa(unescape(encodeURIComponent(csv))), directory: Directory.Cache });
  await Share.share({ title: "Grocery product backup", url: result.uri, dialogTitle: "Save or send backup" });
}
