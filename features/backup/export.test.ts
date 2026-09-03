import { describe, expect, it } from "vitest";
import { productsToCsv } from "./export";
import type { Product } from "@/features/products/types";

describe("CSV export", () => {
  it("escapes quotes and exports integer prices", () => {
    const product: Product = {
      id: "p1", storeId: "s1", name: 'Snack "Large"', normalizedName: "snack large",
      priceKhr: 2500, status: "ACTIVE", version: 1, updatedAt: "2026-09-03T00:00:00Z", updatedBy: "Mom",
    };
    const csv = productsToCsv([product]);
    expect(csv).toContain('"Snack ""Large"""');
    expect(csv).toContain('"2500"');
  });
});
