import { z } from "zod";

export const productDraftSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name").max(160),
  priceKhr: z.number().int("Use a whole riel amount").min(0, "Price cannot be negative"),
  barcode: z.string().trim().max(64).optional(),
  itemCode: z.string().trim().max(40).optional(),
  category: z.string().trim().max(60).optional(),
});
