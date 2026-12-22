import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/security/rateLimit", () => ({ checkRateLimit: () => null }));

import { AUTHZ_CAPABILITY, GET } from "@/app/api/ops/workbench-metrics/route";
import { POST as clmmPositions } from "@/app/api/insights/clmm-positions/route";
import { recordProviderCall, recordWorkbenchRequest, resetWorkbenchMetricsForTests } from "@/server/observability/workbenchMetrics";
import { WALLET_SESSION_COOKIE, encodeWalletCookie } from "@/server/security/walletSession";

const WALLET = "0x1234567890123456789012345678901234567890";

function request(cookie?: string) {
  return new Request("http://localhost/api/ops/workbench-metrics", { headers: cookie ? { cookie } : {} });
}

const operatorCookie = `${WALLET_SESSION_COOKIE}=${encodeWalletCookie(WALLET)}`;

describe("workbench metrics operations route", () => {
  beforeEach(() => resetWorkbenchMetricsForTests());

  it("declares the operations:read capability", () => {
    expect(AUTHZ_CAPABILITY).toBe("operations:read");
  });

  it("denies callers without a wallet session", async () => {
    const response = await GET(request());
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toEqual({ error: "auth_error", reason: "anonymous" });
  });

  it("denies a forged session cookie", async () => {
    const response = await GET(request(`${WALLET_SESSION_COOKIE}=v2:${WALLET}:0000000000000000`));
    expect(response.status).toBe(403);
  });

  it("returns the per-workbench snapshot shape for an authorized session", async () => {
    for (let index = 0; index < 100; index += 1) {
      recordWorkbenchRequest("fee-analysis", { durationMs: index + 1, outcome: index < 5 ? "provider_error" : "success" });
    }
    recordProviderCall("fee-analysis", { provider: "stellar_horizon", durationMs: 120, outcome: "http_5xx" });
    recordWorkbenchRequest("path-payment", { durationMs: 40, outcome: "success" });

    const response = await GET(request(operatorCookie));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json();
    expect(body).toMatchObject({
      scope: "instance",
      windowMinutes: 60,
      shortWindowMinutes: 5,
      percentileMethod: "nearest-rank",
      slo: { availabilityTarget: 99, latencyP95TargetMs: 5000, minLatencySamples: 20, minAvailabilitySamples: 100 },
      droppedSamples: 0,
    });
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
    expect(body.workbenches.map((row: { workbench: string }) => row.workbench)).toEqual(["fee-analysis", "path-payment"]);
    expect(body.workbenches[0]).toEqual({
      workbench: "fee-analysis",
      requests: 100,
      eligibleRequests: 100,
      failures: 5,
      outcomes: { success: 95, client_error: 0, rate_limited: 0, provider_error: 5, timeout: 0, internal_error: 0 },
      p50LatencyMs: 50,
      p95LatencyMs: 95,
      errorRate: 5,
      slo: {
        availabilityTarget: 99,
        latencyP95TargetMs: 5000,
        sli: 95,
        burnRateShort: 5,
        burnRateLong: 5,
        availabilityEvaluated: true,
        latencyEvaluated: true,
      },
      status: "breaching",
      breaches: ["error_rate"],
      providers: [
        {
          provider: "stellar_horizon",
          calls: 1,
          failures: 1,
          errorRate: 100,
          p95LatencyMs: 120,
          outcomes: { ok: 0, http_4xx: 0, throttled: 0, http_5xx: 1, network_error: 0, timeout: 0 },
        },
      ],
    });
    expect(body.workbenches[1]).toMatchObject({ status: "insufficient_data", p95LatencyMs: 40, errorRate: 0 });
  });

  it("reflects requests served by an instrumented workbench route", async () => {
    const invalid = await clmmPositions(
      new Request("http://localhost/api/insights/clmm-positions", { method: "POST", body: "not-json" }) as never,
    );
    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toEqual({ error: "invalid_json" });

    const body = await (await GET(request(operatorCookie))).json();
    const row = body.workbenches.find((entry: { workbench: string }) => entry.workbench === "clmm-positions");
    expect(row).toMatchObject({ requests: 1, eligibleRequests: 0, errorRate: null, p95LatencyMs: null });
    expect(row.outcomes.client_error).toBe(1);
  });
});
