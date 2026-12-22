import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LiquidityWorkbench } from "@/components/research/liquidity-depth/LiquidityWorkbench";
import { ResearchLocaleProvider } from "@/i18n/research/client";
import { analyseLiquidity } from "@/server/research/liquidity-depth/service";
import { orderbookMultipleLevels } from "../liquidity-depth/fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderTurkish(input?: typeof orderbookMultipleLevels) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const report = analyseLiquidity(JSON.parse(String(init?.body ?? "{}")));
      return { ok: true, status: 200, json: async () => ({ report }) } as unknown as Response;
    }),
  );

  return render(
    <ResearchLocaleProvider locale="tr">
      <LiquidityWorkbench input={input} account="GABC" network="stellar-pubnet" />
    </ResearchLocaleProvider>,
  );
}

describe("a workbench under the Turkish locale", () => {
  it("translates the empty state", () => {
    renderTurkish();

    expect(screen.getByText(/Yüklü bir platform anlık görüntüsü yok/)).toBeTruthy();
    expect(screen.queryByText(/No venue snapshot is loaded/)).toBeNull();
  });

  it("translates headings, table headers and status labels but leaves data values alone", async () => {
    renderTurkish(orderbookMultipleLevels);

    const ladder = await screen.findByRole("table", { name: /işlem büyüklüğüne göre kapasite/ });
    expect(within(ladder).getByRole("columnheader", { name: "Efektif fiyat" })).toBeTruthy();
    expect(within(ladder).getByRole("columnheader", { name: "Büyüklük (XLM)" })).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Platform" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Kapsam ve varsayımlar" })).toBeTruthy();

    // Amounts are rendered exactly as in English: 150 XLM for 74.5 USDC.
    const row = within(ladder).getByRole("rowheader", { name: "150" }).closest("tr")!;
    expect(within(row).getByText("74.5")).toBeTruthy();

    expect(screen.queryByText("Effective price")).toBeNull();
    expect(screen.queryByText("Coverage and assumptions")).toBeNull();
  });
});
