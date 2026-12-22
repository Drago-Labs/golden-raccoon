import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperationsSloPanel } from "@/components/OperationsSloPanel";
import { WorkbenchMetricsTable } from "@/components/operations/WorkbenchMetricsTable";
import {
  getWorkbenchMetricsSnapshot,
  recordProviderCall,
  recordWorkbenchRequest,
  resetWorkbenchMetricsForTests,
  withWorkbenchMetrics,
} from "@/server/observability/workbenchMetrics";

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0);

function buildSnapshot() {
  resetWorkbenchMetricsForTests();
  // fee-analysis: 100 eligible requests, 4 failures, p95 = 1,900 ms -> breaching on error rate.
  for (let index = 0; index < 100; index += 1) {
    recordWorkbenchRequest("fee-analysis", { durationMs: (index + 1) * 20, outcome: index < 4 ? "provider_error" : "success" }, T0);
  }
  for (let index = 0; index < 10; index += 1) {
    recordWorkbenchRequest("fee-analysis", { durationMs: 3, outcome: "client_error" }, T0);
  }
  for (let index = 0; index < 40; index += 1) {
    recordProviderCall("fee-analysis", { provider: "stellar_horizon", durationMs: 300 + index, outcome: index < 10 ? "http_5xx" : "ok" }, T0);
  }
  recordProviderCall("fee-analysis", { provider: "stellar_rpc", durationMs: 80, outcome: "ok" }, T0);
  // path-payment: healthy, p95 = 250 ms.
  for (let index = 0; index < 100; index += 1) {
    recordWorkbenchRequest("path-payment", { durationMs: index < 90 ? 100 : 250, outcome: "success" }, T0);
  }
  // quorum-map: low sample.
  recordWorkbenchRequest("quorum-map", { durationMs: 7_250, outcome: "timeout" }, T0);
  // clmm-positions: wrapped but never called.
  withWorkbenchMetrics("clmm-positions", async () => "ok");
  return getWorkbenchMetricsSnapshot(T0);
}

function workbenchOrder() {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getByRole("rowheader").textContent);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WorkbenchMetricsTable", () => {
  it("shows p95 latency and error rate for every workbench, worst first", () => {
    render(<WorkbenchMetricsTable snapshot={buildSnapshot()} />);

    expect(workbenchOrder()).toEqual(["fee-analysis", "quorum-map", "path-payment", "clmm-positions"]);

    expect(screen.getByTestId("p95-fee-analysis").textContent).toBe("1,900 ms");
    expect(screen.getByTestId("error-rate-fee-analysis").textContent).toBe("4.00%4 of 100 failed");
    expect(screen.getByTestId("requests-fee-analysis").textContent).toBe("11010 client-caused, excluded");
    expect(screen.getByTestId("status-fee-analysis").textContent).toBe("Breaching: error rate");

    expect(screen.getByTestId("p95-path-payment").textContent).toBe("250 ms");
    expect(screen.getByTestId("error-rate-path-payment").textContent).toBe("0.00%0 of 100 failed");
    expect(screen.getByTestId("status-path-payment").textContent).toBe("Healthy");

    expect(screen.getByTestId("p95-quorum-map").textContent).toBe("7,250 mslow sample (n=1), not judged");
    expect(screen.getByTestId("error-rate-quorum-map").textContent).toBe("100.00%1 of 1 failed, not judged");
    expect(screen.getByTestId("status-quorum-map").textContent).toBe("Insufficient data");
  });

  it("says no data instead of zero for a workbench without requests", () => {
    render(<WorkbenchMetricsTable snapshot={buildSnapshot()} />);
    expect(screen.getByTestId("p95-clmm-positions").textContent).toBe("No data");
    expect(screen.getByTestId("error-rate-clmm-positions").textContent).toBe("No data");
    expect(screen.getByTestId("status-clmm-positions").textContent).toBe("No data");
  });

  it("breaks provider calls down per workbench", () => {
    render(<WorkbenchMetricsTable snapshot={buildSnapshot()} />);
    const row = screen.getByTestId("workbench-row-fee-analysis");
    expect(within(row).getByText(/41 calls · 2 providers/)).toBeTruthy();
    expect(screen.getByTestId("provider-fee-analysis-stellar_horizon").textContent).toBe(
      "stellar_horizon: 40 calls, 25.00% failed, p95 337 ms",
    );
    expect(screen.getByTestId("provider-fee-analysis-stellar_rpc").textContent).toBe("stellar_rpc: 1 call, 0.00% failed, p95 80 ms");
    expect(within(screen.getByTestId("workbench-row-path-payment")).getByText("No provider calls")).toBeTruthy();
  });

  it("uses accessible table semantics with a caption, header cells and sort state", () => {
    render(<WorkbenchMetricsTable snapshot={buildSnapshot()} />);

    const table = screen.getByRole("table");
    expect(within(table).getByText(/p95 latency and error rate per workbench over the last 60 minutes on this server instance/)).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((header) => header.textContent?.replace(/[▲▼↕].*$/, ""))).toEqual([
      "Workbench",
      "SLO status",
      "p95 latency",
      "Error rate",
      "Requests",
      "SLO target",
      "Provider calls",
    ]);
    expect(screen.getAllByRole("rowheader")).toHaveLength(4);
    expect(screen.getByRole("columnheader", { name: /SLO status/ }).getAttribute("aria-sort")).toBe("ascending");
    expect(screen.getByRole("columnheader", { name: /p95 latency/ }).getAttribute("aria-sort")).toBe("none");
    expect(screen.getByRole("region", { name: /Workbench latency and error metrics table/ })).toBeTruthy();
  });

  it("sorts by p95 latency and keeps rows without data last", () => {
    render(<WorkbenchMetricsTable snapshot={buildSnapshot()} />);

    fireEvent.click(screen.getByRole("button", { name: /p95 latency/ }));
    expect(screen.getByRole("columnheader", { name: /p95 latency/ }).getAttribute("aria-sort")).toBe("descending");
    expect(workbenchOrder()).toEqual(["quorum-map", "fee-analysis", "path-payment", "clmm-positions"]);

    fireEvent.click(screen.getByRole("button", { name: /p95 latency/ }));
    expect(screen.getByRole("columnheader", { name: /p95 latency/ }).getAttribute("aria-sort")).toBe("ascending");
    expect(workbenchOrder()).toEqual(["path-payment", "fee-analysis", "quorum-map", "clmm-positions"]);

    fireEvent.click(screen.getByRole("button", { name: /Workbench/ }));
    expect(workbenchOrder()).toEqual(["clmm-positions", "fee-analysis", "path-payment", "quorum-map"]);
  });

  it("explains an empty snapshot", () => {
    resetWorkbenchMetricsForTests();
    render(<WorkbenchMetricsTable snapshot={getWorkbenchMetricsSnapshot(T0)} />);
    expect(screen.getByTestId("workbench-metrics-empty").textContent).toMatch(/No data/);
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("OperationsSloPanel", () => {
  const health = {
    slos: [{ id: "slo-api-latency", name: "API Latency", target: 99, sli: 99.5, burnRateShort: 0.5, burnRateLong: 0.5, insufficientData: false }],
    incidentTimeline: [],
  };

  function stubFetch(metrics: () => Response) {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      String(input) === "/api/health" ? Response.json(health) : metrics(),
    );
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("renders the per-workbench view next to the existing SLO cards", async () => {
    const snapshot = buildSnapshot();
    const fetchMock = stubFetch(() => Response.json(snapshot));

    render(<OperationsSloPanel />);

    await waitFor(() => expect(screen.getByTestId("workbench-metrics-table")).toBeTruthy());
    expect(await screen.findByText("SLO Error Budgets")).toBeTruthy();
    expect(screen.getByText("API Latency")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Workbench latency and errors" })).toBeTruthy();
    expect(screen.getByTestId("p95-fee-analysis").textContent).toBe("1,900 ms");
    expect(screen.getByTestId("error-rate-fee-analysis").textContent).toContain("4.00%");
    expect(screen.getByText(/In-memory per server instance/)).toBeTruthy();
    expect(fetchMock.mock.calls.map((call) => String(call[0])).sort()).toEqual(["/api/health", "/api/ops/workbench-metrics"]);
  });

  it("explains a missing operations session instead of showing empty metrics", async () => {
    stubFetch(() => Response.json({ error: "auth_error" }, { status: 403 }));
    render(<OperationsSloPanel />);
    expect(await screen.findByText(/need a wallet session with the operations:read capability/)).toBeTruthy();
    expect(screen.queryByTestId("workbench-metrics-table")).toBeNull();
  });

  it("reloads on refresh after a failed load", async () => {
    const snapshot = buildSnapshot();
    let healthy = false;
    stubFetch(() => (healthy ? Response.json(snapshot) : new Response(null, { status: 500 })));

    render(<OperationsSloPanel />);
    expect(await screen.findByText(/could not be loaded/)).toBeTruthy();

    healthy = true;
    fireEvent.click(screen.getByRole("button", { name: "Refresh workbench metrics" }));
    await waitFor(() => expect(screen.getByTestId("workbench-metrics-table")).toBeTruthy());
  });

  it("keeps the original panel when the per-workbench view is turned off", async () => {
    const fetchMock = stubFetch(() => Response.json(buildSnapshot()));
    render(<OperationsSloPanel workbenchMetricsEndpoint={null} />);

    expect(await screen.findByText("SLO Error Budgets")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Workbench latency and errors" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
