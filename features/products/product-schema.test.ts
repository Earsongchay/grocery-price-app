import { describe, expect, it } from "vitest";
import { categoryDraftSchema, productDraftSchema } from "./product-schema";

describe("product draft validation", () => {
  it("accepts a valid product", () => {
    expect(productDraftSchema.safeParse({ name: "Water", priceKhr: 1000 }).success).toBe(true);
  });
  it("rejects decimal and negative prices", () => {
    expect(productDraftSchema.safeParse({ name: "Water", priceKhr: -1 }).success).toBe(false);
    expect(productDraftSchema.safeParse({ name: "Water", priceKhr: 1.5 }).success).toBe(false);
  });
  it("requires a name", () => expect(productDraftSchema.safeParse({ name: " ", priceKhr: 1000 }).success).toBe(false));
});

describe("category validation", () => {
  it("accepts English and Khmer names", () => {
    expect(categoryDraftSchema.safeParse({ nameEn: "Drinks", nameKm: "ភេសជ្ជៈ" }).success).toBe(true);
  });
  it("requires both translations", () => {
    expect(categoryDraftSchema.safeParse({ nameEn: "Drinks", nameKm: "" }).success).toBe(false);
  });
});
