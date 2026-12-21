import { expect, test } from "@playwright/test";

/**
 * Journey for the fee analysis workspace.
 *
 * The endpoint reads storage and chain receipts, so the journey replaces it
 * with a canned report. Every hash and address is an obvious placeholder.
 */


import { feeReport as REPORT } from "../fixtures/insights-reports";


async function stubEndpoint(page: import("@playwright/test").Page, payload: unknown, status = 200) {
  await page.route("**/api/insights/fee-analysis", async (route) => {
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
  });
}

const PAGE_URL = "/insights/fee-analysis?account=0xabcabcabcabcabcabcabcabcabcabcabcabcabca";

test.describe("Network fee analysis", () => {
  test("renders the page shell and an explicit idle state", async ({ page }) => {
    await page.goto(PAGE_URL);

    await expect(page.getByRole("heading", { name: "Network fee analysis", level: 1 })).toBeVisible();
    await expect(page.getByTestId("fee-idle")).toContainText(/no fee policy/i);
  });

  test("reflows on a narrow viewport without horizontal overflow", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.setViewportSize({ width: 375, height: 720 });
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse fees/i }).click();

    await expect(page.getByTestId("fee-summary")).toBeVisible();

    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflows).toBe(false);
  });

  test("shows per-asset totals and no single cross-asset figure", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse fees/i }).click();

    await expect(page.getByTestId("fee-by-network")).toContainText("0.00042");
    await expect(page.getByTestId("fiat-unavailable")).toContainText(/looks like a complete total/i);
  });

  test("lists what the totals do not cover", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse fees/i }).click();

    await expect(page.getByTestId("coverage-table")).toContainText("0xbbb1");
    await expect(page.getByTestId("coverage-table")).toContainText(/counted as 0xaaa4/);
  });

  test("completes the flow with the keyboard alone", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.goto(PAGE_URL);

    await page.getByLabel("Period").focus();
    await page.getByRole("button", { name: /analyse fees/i }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("fee-summary")).toBeVisible();
  });

  test("shows a clear error state when the endpoint fails", async ({ page }) => {
    await stubEndpoint(page, { error: "fee_analysis_failed", message: "The provider did not respond." }, 500);
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse fees/i }).click();

    await expect(page.getByTestId("fee-error")).toContainText("fee_analysis_failed");
  });

  test("links back to transaction history", async ({ page }) => {
    await page.goto(PAGE_URL);

    await expect(page.getByRole("link", { name: /back to transaction history/i })).toBeVisible();
  });
});
