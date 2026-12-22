import { describe, expect, it } from "vitest";
import { batchKeys, clampList, maxItemsFromPages } from "@/server/research/_kit";

describe("research kit limits", () => {
  it("counts items past the cap instead of dropping them silently", () => {
    const result = clampList([1, 2, 3, 4], 2);

    expect(result.kept).toEqual([1, 2]);
    expect(result.omitted).toBe(2);
  });

  it("stops paging once the page budget is spent", () => {
    const result = batchKeys([1, 2, 3, 4, 5], 2, 2);

    expect(result.pages).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(result.omitted).toBe(1);
  });

  it("computes the item budget from page bounds", () => {
    expect(maxItemsFromPages(5, 200)).toBe(1_000);
    expect(maxItemsFromPages(0, 200)).toBe(0);
  });
});
