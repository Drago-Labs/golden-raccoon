import { describe, expect, it } from "vitest";
import { TOKEN_COMPARISON_LIMITS } from "@/server/research/token-comparison/limits";
import { describeWindow, isConsistentWindow, isInsideWindow, ledgerRangeFrom, openWindow } from "@/server/research/token-comparison/window";
import { AS_OF, LEDGER_ANCHOR } from "./fixtures";

const window = openWindow(new Date(AS_OF), 900, { anchor: LEDGER_ANCHOR, lookback: 17_280 });
const timeOnly = openWindow(new Date(AS_OF), 900, { anchor: null, detail: "No ledger-history workbench was selected." });

function instant(observedAt: string | null) {
  return { basis: "instant" as const, observedAt, ledgerRange: null };
}

function ranged(fromLedger: number, toLedger: number) {
  return { basis: "ledger_range" as const, observedAt: null, ledgerRange: { fromLedger, toLedger } };
}

describe("shared data window", () => {
  it("derives every bound from the one as-of instant", () => {
    expect(window.asOf).toBe(AS_OF);
    expect(window.opensAt).toBe("2026-12-01T11:45:00.000Z");
    expect(window.closesAt).toBe(new Date(Date.parse(AS_OF) + TOKEN_COMPARISON_LIMITS.collectionBudgetSeconds * 1_000).toISOString());
    expect(window.ledgerRange).toEqual({
      network: "stellar-testnet",
      fromLedger: 982_720,
      toLedger: 1_000_000,
      anchorClosedAt: "2026-12-01T11:59:57.000Z",
    });
    expect(isConsistentWindow(window)).toBe(true);
  });

  it("is frozen, so a reader cannot widen it for its own side", () => {
    expect(Object.isFrozen(window)).toBe(true);
    expect(Object.isFrozen(window.ledgerRange)).toBe(true);
    expect(() => {
      (window as { opensAt: string }).opensAt = "2020-01-01T00:00:00.000Z";
    }).toThrow(TypeError);
  });

  it("never starts a ledger range below ledger 1", () => {
    expect(ledgerRangeFrom({ network: "stellar-testnet", sequence: 10, closedAt: null }, 500).fromLedger).toBe(1);
  });

  it("accepts instants inside the window, bounds included", () => {
    expect(isInsideWindow(instant(window.opensAt), window).inside).toBe(true);
    expect(isInsideWindow(instant("2026-12-01T12:00:05.000Z"), window).inside).toBe(true);
    expect(isInsideWindow(instant(window.closesAt), window).inside).toBe(true);
  });

  it("rejects stale, late and unstamped instants with the reason", () => {
    const stale = isInsideWindow(instant("2026-12-01T11:44:59.000Z"), window);
    const late = isInsideWindow(instant("2026-12-01T12:05:00.000Z"), window);
    const unstamped = isInsideWindow(instant(null), window);

    expect(stale).toMatchObject({ inside: false });
    expect(!stale.inside && stale.reason).toContain("before the shared window opened");
    expect(!late.inside && late.reason).toContain("after the shared window closed");
    expect(!unstamped.inside && unstamped.reason).toContain("no observation time");
  });

  it("accepts ledger-range evidence only for exactly the shared range", () => {
    expect(isInsideWindow(ranged(982_720, 1_000_000), window).inside).toBe(true);
    expect(isInsideWindow(ranged(982_721, 1_000_000), window).inside).toBe(false);
    expect(isInsideWindow(ranged(982_720, 1_000_001), window).inside).toBe(false);
    expect(isInsideWindow({ basis: "ledger_range", observedAt: null, ledgerRange: null }, window).inside).toBe(false);
    expect(isInsideWindow(ranged(982_720, 1_000_000), timeOnly).inside).toBe(false);
  });

  it("detects a window whose bounds do not follow from its as-of instant", () => {
    expect(isConsistentWindow({ ...window, opensAt: "2026-11-01T00:00:00.000Z" })).toBe(false);
    expect(isConsistentWindow({ ...window, closesAt: "2026-12-02T00:00:00.000Z" })).toBe(false);
    expect(isConsistentWindow({ ...window, ledgerRange: { ...window.ledgerRange!, fromLedger: 2_000_000 } })).toBe(false);
  });

  it("says in words that both assets share the window", () => {
    const statement = describeWindow(window);

    expect(statement).toContain("one data window");
    expect(statement).toContain("before either side was fetched");
    expect(statement).toContain(window.opensAt);
    expect(statement).toContain(window.closesAt);
    expect(statement).toContain("ledgers 982720–1000000 on stellar-testnet");
    expect(statement).toContain("not comparable");
    expect(describeWindow(timeOnly)).toContain("No ledger range applies: No ledger-history workbench was selected.");
  });
});
