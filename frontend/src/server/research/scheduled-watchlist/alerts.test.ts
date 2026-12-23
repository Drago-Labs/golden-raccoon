import { Keypair } from "@stellar/stellar-sdk";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listAlerts, upsertAlertRule } from "@/server/storage";
import * as deliveries from "@/server/observability/alertDeliveries";
import type { WatchlistEntry } from "@/server/types";
import { alertOnResearchFindings } from "./alerts";
import { compareResearch, isFindingSelector, type ResearchRun } from "./model";

vi.mock("server-only", () => ({}));
beforeEach(() => {
  vi.spyOn(deliveries, "deliverAlertToChannel").mockImplementation(async (channel) => ({
    status: "delivered", channel, attemptCount: 1,
    terminal: true, lastAttemptAt: "2026-12-22T03:00:00.000Z",
  }));
});

describe("research finding alerts", () => {
  it("alerts only the rule owner, once per change, through existing delivery routing", async () => {
    const walletAddress = Keypair.random().publicKey();
    const otherWallet = Keypair.random().publicKey();
    const timestamp = "2026-12-22T03:00:00.000Z";
    const entry: WatchlistEntry = {
      id: "watch-usd", walletAddress, identityKey: "usd", chain: "stellar-testnet", symbol: "USD",
      source: "manual_watchlist", createdAt: timestamp,
    };
    for (const [index, account, key] of [
      [0, walletAddress, "stellar-holders/holders.holder_accounts"],
      [1, walletAddress, "issuance-ledger"],
      [2, otherWallet, "stellar-holders"],
    ] as const) {
      await upsertAlertRule({
        id: `research-${walletAddress}-${index}`, walletAddress: account, observationKey: key,
        triggerType: "workbench_finding_changed", threshold: 1, cooldownMinutes: 0, hysteresis: 0,
        direction: "high_is_bad", severity: "medium", enabled: true, createdAt: timestamp, updatedAt: timestamp,
      });
    }

    const metrics = (value: number) => ({
      "holders.holder_accounts": { value, label: "Holder accounts", unit: null },
    });
    const event = (time: string, before: number, after: number): ResearchRun => ({
      scannedAt: time, checks: [{
        workbench: "stellar-holders", status: "completed",
        metrics: metrics(after), changes: compareResearch(metrics(before), metrics(after)),
      }],
    });

    await alertOnResearchFindings(entry, event(timestamp, 10, 10));
    expect(await listAlerts(walletAddress)).toHaveLength(0);
    const first = event(timestamp, 10, 11);
    await alertOnResearchFindings(entry, first);
    const count = vi.mocked(deliveries.deliverAlertToChannel).mock.calls.length;
    expect(count).toBeGreaterThan(0);
    await alertOnResearchFindings(entry, first);
    expect(vi.mocked(deliveries.deliverAlertToChannel)).toHaveBeenCalledTimes(count);
    expect(await listAlerts(walletAddress)).toHaveLength(1);
    expect((await listAlerts(walletAddress))[0].message).toContain("10 → 11");

    await alertOnResearchFindings(entry, event("2026-12-23T03:00:00.000Z", 11, 12));
    expect(await listAlerts(walletAddress)).toHaveLength(2);
    expect(await listAlerts(otherWallet)).toHaveLength(0);
  });

  it("validates workbench and metric selectors", () => {
    expect(isFindingSelector("stellar-holders")).toBe(true);
    expect(isFindingSelector("stellar-holders/holders.holder_accounts")).toBe(true);
    expect(isFindingSelector("issuance-ledger/holders.holder_accounts")).toBe(false);
    expect(isFindingSelector(undefined)).toBe(false);
  });
});
