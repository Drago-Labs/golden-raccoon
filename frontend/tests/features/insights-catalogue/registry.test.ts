import { readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { routeCommands } from "@/lib/commandPalette/registry";
import {
  INSIGHT_CATEGORIES,
  INSIGHT_CHAIN_FAMILIES,
  INSIGHT_STATUSES,
  filterInsightFeatures,
  insightFeatures,
} from "@/lib/insights/registry";

const insightsRoot = resolve(process.cwd(), "src/app/insights");

function discoverInsightSlugs(): string[] {
  return readdirSync(insightsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((slug) => existsSync(resolve(insightsRoot, slug, "page.tsx")))
    .sort();
}

describe("insights feature registry", () => {
  it("registers every insights workbench route", () => {
    const slugs = discoverInsightSlugs();
    const registered = new Set(insightFeatures.map((feature) => feature.slug));

    expect(slugs.length).toBeGreaterThan(0);
    for (const slug of slugs) {
      expect(registered.has(slug), `missing registry entry for /insights/${slug}`).toBe(true);
    }
  });

  it("does not list registry entries without a workbench page", () => {
    for (const feature of insightFeatures) {
      expect(
        existsSync(resolve(insightsRoot, feature.slug, "page.tsx")),
        `registry lists ${feature.slug} but src/app/insights/${feature.slug}/page.tsx is missing`,
      ).toBe(true);
      expect(feature.href).toBe(`/insights/${feature.slug}`);
    }
  });

  it("keeps registry fields valid and unique", () => {
    const slugs = insightFeatures.map((feature) => feature.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const feature of insightFeatures) {
      expect(feature.title.trim().length).toBeGreaterThan(0);
      expect(INSIGHT_CHAIN_FAMILIES.includes(feature.chainFamily)).toBe(true);
      expect(INSIGHT_CATEGORIES.includes(feature.category)).toBe(true);
      expect(INSIGHT_STATUSES.includes(feature.status)).toBe(true);
      expect(feature.dataSources.length).toBeGreaterThan(0);
    }
  });

  it("exposes the same insights routes through the command palette", () => {
    const paletteHrefs = new Set(routeCommands.map((command) => command.href));
    expect(paletteHrefs.has("/insights")).toBe(true);
    for (const feature of insightFeatures) {
      expect(paletteHrefs.has(feature.href)).toBe(true);
    }
  });

  it("filters by search, category, and chain family", () => {
    const stellar = filterInsightFeatures({ chainFamily: "stellar" });
    expect(stellar.every((feature) => feature.chainFamily === "stellar")).toBe(true);
    expect(stellar.length).toBeGreaterThan(0);

    const security = filterInsightFeatures({ category: "Security" });
    expect(security.every((feature) => feature.category === "Security")).toBe(true);

    const matched = filterInsightFeatures({ query: "stellar holders" });
    expect(matched.some((feature) => feature.slug === "stellar-holders")).toBe(true);
    expect(filterInsightFeatures({ query: "zzzz-no-match" })).toEqual([]);
  });
});
