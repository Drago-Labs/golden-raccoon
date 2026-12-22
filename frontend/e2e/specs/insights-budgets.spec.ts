import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { workbenches } from "../../src/server/operations/workbenches/catalog";
import budgets from "../fixtures/insights-budgets.json";

const compressedSizes = new Map<string, number>();

async function compressedSize(asset: string) {
  const cached = compressedSizes.get(asset);
  if (cached !== undefined) return cached;
  const bytes = await readFile(join(process.cwd(), ".next", asset.slice("/_next/".length)));
  const size = gzipSync(bytes).length;
  compressedSizes.set(asset, size);
  return size;
}

test("every insights route has a first-load JavaScript budget", () => {
  expect(Object.keys(budgets).sort()).toEqual([...workbenches].sort());
});

for (const slug of workbenches) {
  test(`first-load JavaScript budget for ${slug}`, async ({ request }) => {
    test.skip(!process.env.CI && !process.env.INSIGHTS_PRODUCTION_BUILD,
      "Budget measurements require a production build");
    const response = await request.get(`/insights/${slug}`);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    // Count unique scripts announced by the initial document. Lazy report
    // chunks fetched after interaction are outside this first-load budget.
    const scripts = new Set(Array.from(
      html.matchAll(/<script[^>]+src="(\/_next\/static\/[^"?]+\.js)"/g),
      ([, asset]) => asset,
    ));
    expect(scripts.size).toBeGreaterThan(0);
    const sizes = await Promise.all(Array.from(scripts, compressedSize));
    const bytes = sizes.reduce((total, size) => total + size, 0);
    const budget = budgets[slug];
    console.log(`${slug}: ${bytes} / ${budget} compressed JS bytes`);
    expect(bytes).toBeLessThanOrEqual(budget);
  });
}
