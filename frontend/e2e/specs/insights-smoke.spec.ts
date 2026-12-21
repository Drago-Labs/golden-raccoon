import { expect, test } from "@playwright/test";
import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { source as axeSource } from "axe-core";
import type { AxeResults } from "axe-core";
import { inspectNetworkSettings, readCurrentSettings } from "../../src/server/research/network-settings";
import { fixtureTransport, historyRecords } from "../../tests/features/network-settings/fixtures";
import { feeReport, vestingReport } from "../fixtures/insights-reports";
import { workbenches } from "../../src/server/operations/workbenches/catalog";

test.use({ serviceWorkers: "block" });

const appDirectory = join(process.cwd(), "src/app/insights");
const actualRoutes = readdirSync(appDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(appDirectory, entry.name, "page.tsx")))
  .map((entry) => entry.name)
  .sort();
const selected = process.env.INSIGHTS_WORKBENCHES?.split(",").filter(Boolean) ?? [...workbenches];

test("workbench catalog includes every insights page", () => {
  expect([...workbenches].sort()).toEqual(actualRoutes);
  expect(new Set(selected).size).toEqual(selected.length);
  for (const slug of selected) expect(actualRoutes).toContain(slug);
});

const reportFixtures = {
  "fee-analysis": { query: "?account=0xabcabcabcabcabcabcabcabcabcabcabcabcabca", report: feeReport,
    button: /analyse fees/i, ready: "fee-summary" },
  "vesting-unlock": { query: "?network=ethereum&chainFamily=evm", report: vestingReport,
    button: /analyse vesting unlocks/i, ready: "vesting-summary" },
} as const;

for (const slug of selected) {
  test(`insights route renders: ${slug}`, async ({ page, baseURL }) => {
    const origin = new URL(baseURL!).origin;
    const fixture = reportFixtures[slug as keyof typeof reportFixtures];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    const external: string[] = [];
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin && url.pathname.startsWith("/api/insights/")) {
        if (slug === "network-settings" && url.pathname === "/api/insights/network-settings") {
          const report = await inspectNetworkSettings({ network: "testnet" }, {
            reader: { read: (network) => readCurrentSettings(network, fixtureTransport("testnet"), 1_000) },
            history: historyRecords,
          });
          return route.fulfill({ json: { report } });
        }
        if (fixture && url.pathname === `/api/insights/${slug}`) {
          return route.fulfill({ json: { report: fixture.report } });
        }
        external.push(url.pathname);
        return route.abort("blockedbyclient");
      }
      if (url.origin === origin) return route.continue();
      if (url.origin === "https://api.web3modal.org" && url.pathname === "/appkit/v1/project-limits") {
        return route.fulfill({ json: {
          planLimits: { tier: "starter", isAboveMauLimit: false, isAboveRpcLimit: false },
        }, headers: { "access-control-allow-origin": origin } });
      }
      external.push(route.request().url());
      await route.abort("blockedbyclient");
    });
    const response = await page.goto(`/insights/${slug}${fixture?.query ?? ""}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.locator("main").first().getByRole("heading").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Workbench unavailable" })).toHaveCount(0);
    await expect(page.getByRole("complementary", { name: "Evidence coverage" })).toBeVisible();
    if (fixture) {
      await page.getByRole("button", { name: fixture.button }).click();
      await expect(page.getByTestId(fixture.ready)).toBeVisible();
    }
    if (slug === "network-settings") {
      await expect(page.getByRole("table", { name: "Current settings" })).toContainText("131072");
    }
    await page.addScriptTag({ content: axeSource });
    const result = await page.evaluate(async () =>
      (window as unknown as { axe: { run(): Promise<AxeResults> } }).axe.run());
    const violations = result.violations
      .filter(({ impact }) => impact === "serious" || impact === "critical")
      .map(({ id, help, nodes }) => ({ id, help, targets: nodes.map(({ target }) => target) }));
    expect.soft(violations, `axe violations on ${slug}`).toEqual([]);
    expect.soft(errors, `console errors on ${slug}`).toEqual([]);
    expect.soft(external, `external requests on ${slug}`).toEqual([]);
  });
}
