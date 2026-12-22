import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ProviderHealthRegistry,
  ProviderUnavailableError,
  getProviderHealthRegistry,
  mapSharedProvider,
  resetProviderHealthRegistryForTests,
} from "./healthRegistry";
import { resolveProviderName } from "@/server/observability/workbenchMetrics/providers";
import { withWorkbenchMetrics } from "@/server/observability/workbenchMetrics";

afterEach(() => {
  resetProviderHealthRegistryForTests();
  vi.unstubAllGlobals();
});

describe("ProviderHealthRegistry", () => {
  it("opens after consecutive failures and fails fast until the backoff elapses", () => {
    let clock = 1_000;
    const registry = new ProviderHealthRegistry({ failureThreshold: 2, openMs: 1_000, now: () => clock });

    registry.acquire("horizon");
    registry.failure("horizon", 12, "timeout");
    expect(registry.state("horizon")).toBe("closed");

    registry.acquire("horizon");
    registry.failure("horizon", 15, "timeout");
    expect(registry.state("horizon")).toBe("open");
    expect(() => registry.acquire("horizon")).toThrow(ProviderUnavailableError);

    clock = 1_999;
    expect(registry.state("horizon")).toBe("open");

    clock = 2_000;
    expect(registry.state("horizon")).toBe("half_open");
    expect(registry.acquire("horizon")).toBe("half_open");
    expect(() => registry.acquire("horizon")).toThrow(ProviderUnavailableError);

    registry.success("horizon", 8);
    expect(registry.state("horizon")).toBe("closed");
    expect(registry.snapshot().find((row) => row.provider === "horizon")?.consecutiveFailures).toBe(0);
  });

  it("backs off further after a failed half-open probe", () => {
    let clock = 0;
    const registry = new ProviderHealthRegistry({ failureThreshold: 1, openMs: 1_000, maxOpenMs: 8_000, now: () => clock });

    registry.failure("dexscreener", 20, "down");
    expect(registry.snapshot().find((row) => row.provider === "dexscreener")?.nextRetryAt).toBe(1_000);

    clock = 1_000;
    registry.acquire("dexscreener");
    registry.failure("dexscreener", 20, "still down");
    expect(registry.state("dexscreener")).toBe("open");
    expect(registry.snapshot().find((row) => row.provider === "dexscreener")?.nextRetryAt).toBe(3_000);
  });

  it("keeps provider breakers independent", () => {
    const registry = new ProviderHealthRegistry({ failureThreshold: 1, openMs: 5_000, now: () => 0 });
    registry.failure("goplus", 10, "down");
    expect(registry.state("goplus")).toBe("open");
    expect(registry.state("horizon")).toBe("closed");
    expect(registry.acquire("horizon")).toBe("closed");
  });
});

describe("shared provider fetch guard", () => {
  it("maps DexScreener and GoPlus hosts onto the shared registry", () => {
    expect(mapSharedProvider(resolveProviderName("https://api.dexscreener.com/latest/dex/search?q=USDC"))).toBe("dexscreener");
    expect(mapSharedProvider(resolveProviderName("https://api.gopluslabs.io/api/v1/token_security/1"))).toBe("goplus");
    expect(mapSharedProvider(resolveProviderName("https://horizon.stellar.org/ledgers"))).toBe("horizon");
  });

  it("stops repeated slow Horizon calls across workbenches once the breaker opens", async () => {
    resetProviderHealthRegistryForTests();
    const fetchMock = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      throw new Error("horizon timeout");
    });
    vi.stubGlobal("fetch", fetchMock);

    const holders = withWorkbenchMetrics("stellar-holders", async () => {
      await fetch("https://horizon.stellar.org/accounts/GTEST");
      return "ok";
    });
    const pathPayment = withWorkbenchMetrics("path-payment", async () => {
      await fetch("https://horizon.stellar.org/paths");
      return "ok";
    });

    for (let index = 0; index < 3; index += 1) {
      await expect(holders()).rejects.toThrow("horizon timeout");
    }

    const started = Date.now();
    const blocked = await pathPayment();
    const elapsed = Date.now() - started;

    expect(getProviderHealthRegistry().state("horizon")).toBe("open");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(elapsed).toBeLessThan(30);
    expect(blocked).toBeInstanceOf(Response);
    expect((blocked as Response).status).toBe(503);
    await expect((blocked as Response).json()).resolves.toMatchObject({ error: "provider_unavailable", provider: "horizon" });
  });
});
