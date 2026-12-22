import { afterEach, describe, expect, it } from "vitest";
import { serverCache } from "@/server/cache";
import { resetInsightsGuardForTests, withInsightsGuard } from "./insightsGuard";

afterEach(() => {
  resetInsightsGuardForTests();
  serverCache.clear();
});

function post(body: unknown, ip = "203.0.113.10") {
  return new Request("http://localhost/api/insights/stellar-holders", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
      "x-insights-cache-test": "1",
    },
    body: JSON.stringify(body),
  });
}

describe("withInsightsGuard", () => {
  it("returns a cached body for identical normalised inputs without calling the handler again", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return Response.json({ report: { calls } });
    };

    const first = await withInsightsGuard(post({ issuer: " GABC ", code: "USD" }), handler);
    const second = await withInsightsGuard(post({ code: "USD", issuer: "GABC" }), handler);

    expect(calls).toBe(1);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(second.headers.get("Cache-Control")).toContain("max-age=");
    await expect(second.json()).resolves.toEqual({ report: { calls: 1 } });
  });

  it("rate limits by IP and returns Retry-After", async () => {
    const handler = async () => Response.json({ ok: true });
    let limited: Response | undefined;
    for (let index = 0; index < 41; index += 1) {
      const response = await withInsightsGuard(post({ n: index }, "198.51.100.20"), handler);
      if (response.status === 429) limited = response;
    }
    expect(limited).toBeDefined();
    expect(limited?.headers.get("Retry-After")).toMatch(/^\d+$/);
    await expect(limited?.json()).resolves.toMatchObject({ error: "rate_limited" });
  });

  it("rate limits by wallet independently of request shape", async () => {
    const wallet = "GCO26XZOAAZEMBXUBKOP5Y2D4D3ZNNV65VOKMUDJ5PZJB5F3BFF6IUU6";
    const handler = async () => Response.json({ ok: true });
    let limited: Response | undefined;
    for (let index = 0; index < 21; index += 1) {
      const response = await withInsightsGuard(
        post({ walletAddress: wallet, n: index }, `203.0.113.${index + 1}`),
        handler,
      );
      if (response.status === 429) limited = response;
    }
    expect(limited?.status).toBe(429);
    expect(limited?.headers.get("Retry-After")).toBeTruthy();
  });

  it("does not cache mutating snapshot writes", async () => {
    let calls = 0;
    const handler = async () => {
      calls += 1;
      return Response.json({ saved: calls }, { status: 200 });
    };
    const request = () =>
      new Request("http://localhost/api/insights/token-comparison/snapshots", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.77", "x-insights-cache-test": "1" },
        body: JSON.stringify({ comparison: { id: 1 } }),
      });

    await withInsightsGuard(request(), handler);
    await withInsightsGuard(request(), handler);
    expect(calls).toBe(2);
  });
});
