import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ComparisonResult } from "@/components/research/token-comparison/ComparisonResult";
import { SavedComparisonView } from "@/components/research/token-comparison/SavedComparisonView";
import { TokenComparisonWorkspace } from "@/components/research/token-comparison/TokenComparisonWorkspace";
import { TokenComparisonError } from "@/server/research/token-comparison/errors";
import { createComparisonSnapshot, readComparisonSnapshot } from "@/server/research/token-comparison/savedComparison";
import type { TokenComparisonReport } from "@/server/research/token-comparison/schema";
import { compareTokens } from "@/server/research/token-comparison/service";
import { AQUA, USDC, fixtureDeps, runFixtureComparison, shiftedScan, snapshotAdapter, type FixtureOptions } from "./fixtures";

let comparison: TokenComparisonReport;
let staleComparison: TokenComparisonReport;
let failedComparison: TokenComparisonReport;

beforeAll(async () => {
  comparison = await runFixtureComparison();
  staleComparison = await runFixtureComparison({ scans: { [AQUA]: () => shiftedScan(AQUA, -3_600) } });
  failedComparison = await runFixtureComparison({
    scans: {
      [AQUA]: () => {
        throw new Error("down");
      },
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function row(key: string): HTMLElement {
  return screen.getByTestId(`row-${key}`);
}

describe("aligned evidence table", () => {
  it("is a real table with a caption, column headers, group headers and row headers", () => {
    render(<ComparisonResult comparison={comparison} />);

    const table = screen.getByRole("table");

    expect(table.querySelector("caption")?.textContent).toContain("Aligned evidence for USDC (left) and AQUA (right)");
    expect(within(table).getByRole("columnheader", { name: "Left · USDC" })).toBeTruthy();
    expect(within(table).getByRole("columnheader", { name: "Right · AQUA" })).toBeTruthy();
    expect(within(table).getByRole("columnheader", { name: "Difference" })).toBeTruthy();
    expect(within(table).getByRole("rowheader", { name: "Buy risk" })).toBeTruthy();
    expect(table.querySelectorAll("th[scope='colgroup']")).toHaveLength(3);
    expect(within(table).getByText("Holder distribution")).toBeTruthy();
  });

  it("labels every difference type in text, not by colour alone", () => {
    render(<ComparisonResult comparison={comparison} />);

    expect(within(row("risk.buy_risk")).getByText("Different")).toBeTruthy();
    expect(within(row("risk.confidence")).getByText("Equal")).toBeTruthy();
    expect(within(row("market.volume_24h_usd")).getByText("Only on left")).toBeTruthy();
    expect(within(row("risk.source.Liquidity pools")).getByText("Only on right")).toBeTruthy();
    // Each badge pairs its label with an icon, and the row repeats the type as data.
    expect(row("risk.buy_risk").querySelector("svg[aria-hidden='true']")).toBeTruthy();
    expect(row("risk.buy_risk").getAttribute("data-difference")).toBe("different");
    expect(row("risk.confidence").getAttribute("data-difference")).toBe("equal");
  });

  it("shows numeric deltas with their unit and the higher side by name", () => {
    render(<ComparisonResult comparison={comparison} />);

    expect(within(row("risk.buy_risk")).getByText(/AQUA is higher by 26 points \(0–100\)/)).toBeTruthy();
    expect(within(row("holders.issued_supply")).getByText(/USDC is higher by 5,000,000,000 base units/)).toBeTruthy();
    expect(within(row("holders.issued_supply")).getByText(/10,000,000,000/)).toBeTruthy();
  });

  it("marks stale rows not comparable, with the reason and without a delta", () => {
    render(<ComparisonResult comparison={staleComparison} />);

    const stale = row("risk.buy_risk");

    expect(within(stale).getByText("Not comparable")).toBeTruthy();
    expect(within(stale).getByText(/before the shared window opened/)).toBeTruthy();
    expect(within(stale).getByText("Outside the shared window")).toBeTruthy();
    expect(within(stale).queryByText(/is higher by/)).toBeNull();
  });

  it("can hide equal rows without hiding any difference", () => {
    render(<ComparisonResult comparison={comparison} />);

    fireEvent.click(screen.getByLabelText("Show equal rows"));

    expect(screen.queryByTestId("row-risk.confidence")).toBeNull();
    expect(screen.getByTestId("row-risk.buy_risk")).toBeTruthy();
    expect(screen.getByTestId("row-risk.source.Liquidity pools")).toBeTruthy();
  });
});

describe("window statement and data age", () => {
  it("states the shared window in words next to the differences", () => {
    render(<ComparisonResult comparison={comparison} />);

    const statement = screen.getByTestId("window-statement");

    expect(within(statement).getByRole("heading", { name: "Same data window for both assets" })).toBeTruthy();
    expect(statement.textContent).toContain(comparison.windowStatement);
    expect(statement.textContent).toContain("982720–1000000 on stellar-testnet");
    expect(screen.getByRole("table").querySelector("caption")?.textContent).toContain(
      "Differences are computed from the same data window for both assets",
    );
    // The statement precedes the table in reading order.
    expect(statement.compareDocumentPosition(screen.getByRole("table")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows data age per side", () => {
    render(<ComparisonResult comparison={comparison} />);

    expect(screen.getByTestId("data-age-left").textContent).toContain("Newest evidence 14 s old, oldest 23 s old when compared.");
    expect(screen.getByTestId("data-age-right").textContent).toContain("Newest evidence 9 s old, oldest 23 s old when compared.");
    expect(within(row("risk.buy_risk")).getByText(/2026-12-01 12:00:05 UTC · 15 s old/)).toBeTruthy();
    expect(within(row("risk.buy_risk")).getByText(/2026-12-01 12:00:08 UTC · 12 s old/)).toBeTruthy();
  });

  it("shows a stale side's age and how much of it is outside the window", () => {
    render(<ComparisonResult comparison={staleComparison} />);

    const right = screen.getByTestId("side-right");

    expect(within(right).getByText(/oldest 60 min old when compared/)).toBeTruthy();
    expect(within(right).getByText(/marked not comparable below/)).toBeTruthy();
    expect(within(screen.getByTestId("side-left")).queryByText(/marked not comparable below/)).toBeNull();
  });

  it("reports a failed side on that side only", () => {
    render(<ComparisonResult comparison={failedComparison} />);

    const right = screen.getByTestId("side-right");

    expect(within(right).getByText("Unavailable")).toBeTruthy();
    expect(within(right).getByText(/read failed before it returned any evidence/)).toBeTruthy();
    expect(within(screen.getByTestId("side-left")).queryByText("Unavailable")).toBeNull();
    expect(within(row("risk.buy_risk")).getByText("Not comparable")).toBeTruthy();
    expect(within(row("risk.buy_risk")).getByText("Not reported")).toBeTruthy();
  });

  it("shows an empty state when neither side returned evidence", () => {
    render(<ComparisonResult comparison={{ ...comparison, rows: [] }} />);

    expect(screen.getByTestId("evidence-empty")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

/** Backs the workspace's `fetch` with the real service and the real save path. */
function installServiceFetch(options: FixtureOptions = {}, delayMs = 0) {
  const adapter = snapshotAdapter();
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));

    const body = JSON.parse(String(init?.body ?? "{}"));

    if (url.endsWith("/snapshots")) {
      const created = await createComparisonSnapshot(body.comparison, {}, adapter);

      return { ok: true, status: 201, json: async () => ({ ...created, shareUrl: `/snapshots/${created.id}`, downloadUrl: "" }) } as unknown as Response;
    }

    try {
      const result = await compareTokens(body, fixtureDeps(options));

      return { ok: true, status: 200, json: async () => ({ comparison: result }) } as unknown as Response;
    } catch (error) {
      const failure = error as TokenComparisonError;

      return { ok: false, status: failure.status, json: async () => ({ error: failure.code, message: failure.message }) } as unknown as Response;
    }
  });

  vi.stubGlobal("fetch", fetchMock);

  return { fetchMock, adapter };
}

function fillPair(left: string, right: string) {
  fireEvent.change(screen.getByLabelText("Left asset identifier"), { target: { value: left } });
  fireEvent.change(screen.getByLabelText("Left asset network"), { target: { value: "stellar-testnet" } });
  fireEvent.change(screen.getByLabelText("Right asset identifier"), { target: { value: right } });
  fireEvent.change(screen.getByLabelText("Right asset network"), { target: { value: "stellar-testnet" } });
}

describe("TokenComparisonWorkspace", () => {
  it("shows an explicit empty state and does not compare on load, even when prefilled", () => {
    const { fetchMock } = installServiceFetch();

    render(<TokenComparisonWorkspace initial={{ left: USDC, right: AQUA }} />);

    expect(screen.getByText(/No comparison yet/)).toBeTruthy();
    expect((screen.getByLabelText("Left asset identifier") as HTMLInputElement).value).toBe(USDC);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("compares two assets with the selected workbenches and states the window", async () => {
    const { fetchMock } = installServiceFetch();

    render(<TokenComparisonWorkspace />);
    fillPair(USDC, AQUA);
    fireEvent.click(screen.getByLabelText(/Holder distribution/));
    fireEvent.click(screen.getByLabelText(/Issuance ledger/));
    fireEvent.click(screen.getByRole("button", { name: "Compare assets" }));

    await screen.findByTestId("evidence-table");

    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toMatchObject({
      left: { query: USDC, chain: "stellar-testnet" },
      workbenches: ["stellar-holders", "issuance-ledger"],
      maxDataAgeSeconds: 900,
    });
    expect(screen.getByTestId("window-statement").textContent).toContain("one data window");
    expect(screen.getByTestId("row-issuance.net_issued")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Comparison ready.");
  });

  it("shows a loading state for each side while the comparison runs", async () => {
    installServiceFetch({}, 30);

    render(<TokenComparisonWorkspace initial={{ left: USDC, right: AQUA, leftChain: "stellar-testnet", rightChain: "stellar-testnet" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Compare assets" }));

    expect(screen.getByTestId("loading-left").textContent).toContain(USDC);
    expect(screen.getByTestId("loading-right").textContent).toContain(AQUA);
    expect(screen.getByRole("button", { name: "Comparing…" })).toHaveProperty("disabled", true);

    await screen.findByTestId("evidence-table");
    expect(screen.queryByTestId("loading-left")).toBeNull();
  });

  it("rejects identical inputs in the form without a request", () => {
    const { fetchMock } = installServiceFetch();

    render(<TokenComparisonWorkspace />);
    fillPair(USDC, USDC);
    fireEvent.click(screen.getByRole("button", { name: "Compare assets" }));

    expect(screen.getByRole("alert").textContent).toContain("Choose two different assets.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows a typed error when the service rejects the pair", async () => {
    installServiceFetch();

    render(<TokenComparisonWorkspace />);
    fireEvent.change(screen.getByLabelText("Left asset identifier"), { target: { value: USDC } });
    fireEvent.change(screen.getByLabelText("Left asset network"), { target: { value: "stellar-testnet" } });
    fireEvent.change(screen.getByLabelText("Right asset identifier"), { target: { value: USDC.toLowerCase() } });
    fireEvent.change(screen.getByLabelText("Right asset network"), { target: { value: "stellar-testnet" } });
    fireEvent.click(screen.getByRole("button", { name: "Compare assets" }));

    const alert = await screen.findByRole("alert");

    expect(alert.textContent).toContain("These assets could not be compared.");
    expect(alert.textContent).toContain("identical_inputs");
  });

  it("saves the comparison on screen and shows its permalink", async () => {
    const { adapter } = installServiceFetch();

    render(<TokenComparisonWorkspace initial={{ left: USDC, right: AQUA, leftChain: "stellar-testnet", rightChain: "stellar-testnet" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Compare assets" }));
    await screen.findByTestId("evidence-table");
    fireEvent.click(screen.getByRole("button", { name: "Save and get a permalink" }));

    const link = await screen.findByTestId("comparison-permalink");

    await waitFor(() => expect(adapter.records).toHaveLength(1));
    expect(link.getAttribute("href")).toBe(`/snapshots/${adapter.records[0].id}`);
    expect(screen.getByRole("button", { name: "Revoke" })).toBeTruthy();
  });
});

describe("SavedComparisonView", () => {
  it("renders the stored comparison with its window and says it was not re-run", async () => {
    const adapter = snapshotAdapter();
    const created = await createComparisonSnapshot(staleComparison, {}, adapter);
    const result = await readComparisonSnapshot(created.id, adapter);

    if (!result.ok) throw new Error(result.detail);

    render(<SavedComparisonView snapshot={result.snapshot} />);

    expect(screen.getByRole("heading", { level: 1, name: "USDC and AQUA" })).toBeTruthy();
    expect(screen.getByTestId("stored-notice").textContent).toContain("It was not re-run when you opened this link.");
    expect(screen.getByTestId("window-statement").textContent).toContain(staleComparison.windowStatement);
    expect(within(row("risk.buy_risk")).getByText("Not comparable")).toBeTruthy();
    expect(screen.getByText(created.hash)).toBeTruthy();

    const rerun = screen.getByRole("link", { name: "Run this comparison again (new data window)" });

    expect(rerun.getAttribute("href")).toContain("/insights/token-comparison?left=USDC");
    expect(rerun.getAttribute("href")).toContain("workbenches=stellar-holders%2Cissuance-ledger");
  });
});
