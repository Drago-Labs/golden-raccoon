import { describe, expect, it, vi } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import { addWatchlistEntry, removeWatchlistEntry } from "@/server/storage";
import type { WatchlistEntry } from "@/server/types";
import { changeResearch, claimResearch, finishResearch, readOwnedResearch } from "./store";
import { runScheduledResearch } from "./runner";
import type { WorkbenchAdapter } from "../token-comparison/workbenches";

vi.mock("server-only", () => ({}));

const issuer = Keypair.random().publicKey();
const wallet = Keypair.random().publicKey();
const seed = "2026-12-20T03:00:00.000Z";

describe("scheduled watchlist research", () => {
  it("stores a baseline, preserves it across failed checks, and highlights the next successful change", async () => {
    const entry: WatchlistEntry = {
      id: "watch-test", walletAddress: wallet, createdAt: seed, identityKey: "usd",
      chain: "stellar-testnet", symbol: "USD", issuer, source: "manual_watchlist",
      researchWorkbenches: ["stellar-holders"],
    };
    const reader: WorkbenchAdapter = {
      id: "stellar-holders", label: "Holders", basis: "instant", description: "Holder snapshot",
      read: vi.fn()
        .mockResolvedValueOnce({ status: "ok", items: [{ key: "holders", label: "Holders", unit: null, value: { type: "number", value: 10 } }] })
        .mockRejectedValueOnce(new Error("provider busy"))
        .mockResolvedValueOnce({ status: "ok", items: [{ key: "holders", label: "Holders", unit: null, value: { type: "number", value: 12 } }] }),
    };
    const deps = {
      claim: vi.fn(async () => [entry]),
      finish: vi.fn(async (_id, _lease, _next, history) => {
        entry.researchHistory = history;
        return true;
      }),
      readers: { "stellar-holders": reader, "issuance-ledger": { ...reader, id: "issuance-ledger" as const } },
      ledgerClock: vi.fn(),
      pace: vi.fn(async () => {}),
    };

    expect(await runScheduledResearch(new Date(seed), deps)).toEqual({ claimed: 1, completed: 1 });
    expect(entry.researchHistory?.[0].checks[0]).toMatchObject({ status: "completed", changes: [] });
    await runScheduledResearch(new Date("2026-12-21T03:00:00Z"), deps);
    expect(entry.researchHistory?.[0].checks[0]).toMatchObject({ status: "unavailable", code: "provider_error" });
    await runScheduledResearch(new Date("2026-12-22T03:00:00Z"), deps);
    expect(entry.researchHistory?.[0].checks[0]).toMatchObject({
      status: "completed", changes: [{ key: "holders", before: { value: 10 }, after: { value: 12 } }],
    });
    expect(deps.claim.mock.calls[0]).toMatchObject([seed, "2026-12-20T03:10:00.000Z", 6]);
    expect(deps.ledgerClock).not.toHaveBeenCalled();
  });

  it("isolates wallets, claims an entry once, and discards a result when its schedule changes", async () => {
    const { entry } = await addWatchlistEntry({
      walletAddress: wallet, identityKey: "schedule-test",
      chain: "stellar-testnet", symbol: "USD", issuer, source: "manual_watchlist",
    });
    try {
      const visitor = Keypair.random().publicKey();
      expect(await readOwnedResearch(entry.id, visitor)).toBeUndefined();
      expect(await changeResearch(entry.id, visitor, ["stellar-holders"], seed)).toBeUndefined();

      await changeResearch(entry.id, wallet, ["stellar-holders"], seed);
      const lease = "2026-12-20T03:10:00.000Z";
      const options = await Promise.all([claimResearch(seed, lease, 6), claimResearch(seed, lease, 6)]);
      expect(options.flatMap((batch) => batch.map((item) => item.id))).toEqual([entry.id]);

      await changeResearch(entry.id, wallet, [], seed);
      expect(await finishResearch(entry.id, lease, seed, [{ scannedAt: seed, checks: [] }])).toBe(false);
      expect(await readOwnedResearch(entry.id, wallet)).toMatchObject({ researchWorkbenches: [] });
    } finally {
      await removeWatchlistEntry(entry.id);
    }
  });
});
