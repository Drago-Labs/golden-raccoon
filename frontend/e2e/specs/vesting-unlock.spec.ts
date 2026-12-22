import { expect, test } from "@playwright/test";

/**
 * Journey for the vesting / unlock workbench.
 *
 * The endpoint reads supported contracts or published schedules, so the journey
 * replaces it with a canned report. No claim, signing, or funds are involved.
 */
import { vestingReport as REPORT } from "../fixtures/insights-reports";


async function stubEndpoint(page: import("@playwright/test").Page, payload: unknown, status = 200) {
  await page.route("**/api/insights/vesting-unlock", async (route) => {
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(payload) });
  });
}

const PAGE_URL = "/insights/vesting-unlock?network=ethereum&chainFamily=evm";

test.describe("Vesting and unlock workbench", () => {
  test("renders the page shell and an explicit idle state", async ({ page }) => {
    await page.goto(PAGE_URL);

    await expect(page.getByRole("heading", { name: "Vesting and unlock schedules", level: 1 })).toBeVisible();
    await expect(page.getByTestId("vesting-idle")).toContainText(/read-only|never claims|no claim/i);
  });

  test("reflows on a narrow viewport without horizontal overflow", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.setViewportSize({ width: 375, height: 720 });
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse vesting unlocks/i }).click();

    await expect(page.getByTestId("vesting-summary")).toBeVisible();

    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflows).toBe(false);
  });

  test("shows distinct published-only and onchain-enforced labels", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse vesting unlocks/i }).click();

    await expect(page.getByTestId("tranche-table")).toContainText(/published-only/i);
    await expect(page.getByTestId("tranche-table")).toContainText(/onchain-enforced/i);
  });

  test("completes the flow with the keyboard alone", async ({ page }) => {
    await stubEndpoint(page, { report: REPORT });
    await page.goto(PAGE_URL);

    await page.getByLabel("Source id").focus();
    await page.getByRole("button", { name: /analyse vesting unlocks/i }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("vesting-summary")).toBeVisible();
  });

  test("shows a clear error state when the endpoint fails", async ({ page }) => {
    await stubEndpoint(page, { error: "vesting_unlock_failed", message: "The provider did not respond." }, 500);
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse vesting unlocks/i }).click();

    await expect(page.getByTestId("vesting-error")).toContainText("vesting_unlock_failed");
  });

  test("never exposes a claim or schedule action", async ({ page }) => {
    const mutations: string[] = [];
    page.on("request", (request) => {
      if (/claim|submit|schedule-tx|execute/i.test(new URL(request.url()).pathname)) {
        mutations.push(request.url());
      }
    });

    await stubEndpoint(page, { report: REPORT });
    await page.goto(PAGE_URL);
    await page.getByRole("button", { name: /analyse vesting unlocks/i }).click();
    await expect(page.getByTestId("vesting-summary")).toBeVisible();
    await expect(page.getByRole("button", { name: /claim/i })).toHaveCount(0);
    expect(mutations).toEqual([]);
  });
});
