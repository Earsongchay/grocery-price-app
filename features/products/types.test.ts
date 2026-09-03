import { describe, expect, it } from "vitest";
import { formatKhr, normalizeProductName } from "./types";

describe("product helpers", () => {
  it("formats whole riel prices", () => expect(formatKhr(12500)).toBe("12,500៛"));
  it("normalizes search names", () => expect(normalizeProductName("  Coca-Cola   330ML ")).toBe("coca-cola 330ml"));
});
