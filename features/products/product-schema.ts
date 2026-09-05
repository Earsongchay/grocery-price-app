import { z } from "zod";

export const productDraftSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name").max(160),
  priceKhr: z.number().int("Use a whole riel amount").min(0, "Price cannot be negative"),
  barcode: z.string().trim().max(64).optional(),
  itemCode: z.string().trim().max(40).optional(),
  categoryId: z.string().uuid().optional().or(z.literal("")),
});

export const categoryDraftSchema = z.object({
  nameEn: z.string().trim().min(1, "Enter the English category name").max(60),
  nameKm: z.string().trim().min(1, "Enter the Khmer category name").max(60),
});
