import { describe, expect, it } from "vitest";
import { alignEvidence } from "@/server/research/token-comparison/alignment";
import { diffValues } from "@/server/research/token-comparison/difference";
import { buildComparisonReport, measureDataAge, summarizeCoverage } from "@/server/research/token-comparison/report";
import type { EvidenceItem, EvidenceValue, GroupOutcome, SideReport } from "@/server/research/token-comparison/schema";
import { openWindow } from "@/server/research/token-comparison/window";
import { AS_OF, FINISHED_AT, LEDGER_ANCHOR } from "./fixtures";

const window = openWindow(new Date(AS_OF), 900, { anchor: LEDGER_ANCHOR, lookback: 17_280 });
const INSIDE = "2026-12-01T12:00:05.000Z";
const STALE = "2026-12-01T09:00:00.000Z";

function item(key: string, value: EvidenceValue, overrides: Partial<EvidenceItem> = {}): EvidenceItem {
  return { key, label: key, value, unit: null, basis: "instant", observedAt: INSIDE, ledgerRange: null, coverageGap: null, ...overrides };
}

function number(value: number): EvidenceValue {
  return { type: "number", value };
}

function ok(items: EvidenceItem[], group: GroupOutcome["group"] = "risk_report"): GroupOutcome {
  return { group, status: "ok", code: null, detail: null, items };
}

function side(name: "left" | "right", groups: GroupOutcome[]): SideReport {
  return { side: name, input: { query: `${name}-asset`, chain: null }, asset: null, topReasons: [], groups };
}

function align(left: GroupOutcome[], right: GroupOutcome[]) {
  return alignEvidence({ left: side("left", left), right: side("right", right) }, window, FINISHED_AT);
}

describe("value differences", () => {
  it("reports equal numbers as equal, within the shared tolerance", () => {
    expect(diffValues(number(0.82), number(0.82))).toEqual({ comparable: true, difference: "equal", delta: null });
    expect(diffValues(number(1), number(1 + 1e-12))).toMatchObject({ difference: "equal" });
  });

  it("computes a numeric delta as right minus left, with the higher side named", () => {
    expect(diffValues(number(22), number(48))).toEqual({
      comparable: true,
      difference: "different",
      delta: { absolute: "26", relativePercent: 118.1818, higher: "right" },
    });
    expect(diffValues(number(50), number(40))).toMatchObject({ delta: { absolute: "-10", relativePercent: -20, higher: "left" } });
  });

  it("gives no relative change against a zero left value", () => {
    expect(diffValues(number(0), number(5))).toMatchObject({ delta: { absolute: "5", relativePercent: null, higher: "right" } });
  });

  it("subtracts amounts exactly, beyond float precision", () => {
    const result = diffValues(
      { type: "amount", value: "900000000000000000000001" },
      { type: "amount", value: "900000000000000000000003" },
    );

    expect(result).toMatchObject({ difference: "different", delta: { absolute: "2", higher: "right" } });
    expect(diffValues({ type: "amount", value: "10000000000" }, { type: "amount", value: "5000000000" })).toMatchObject({
      delta: { absolute: "-5000000000", relativePercent: -50, higher: "left" },
    });
  });

  it("compares text and flags without a delta", () => {
    expect(diffValues({ type: "text", value: "watch" }, { type: "text", value: "avoid" })).toEqual({
      comparable: true,
      difference: "different",
      delta: null,
    });
    expect(diffValues({ type: "flag", value: true }, { type: "flag", value: true })).toMatchObject({ difference: "equal" });
  });

  it("refuses to diff two different value forms", () => {
    expect(diffValues(number(1), { type: "text", value: "1" })).toMatchObject({ comparable: false });
  });
});

describe("evidence alignment", () => {
  it("aligns by key, not by position", () => {
    const rows = align(
      [ok([item("risk.source.A", { type: "text", value: "connected" }), item("risk.source.B", { type: "text", value: "unavailable" })])],
      [ok([item("risk.source.B", { type: "text", value: "unavailable" }), item("risk.source.A", { type: "text", value: "connected" })])],
    );

    expect(rows.map((row) => [row.key, row.difference])).toEqual([
      ["risk.source.A", "equal"],
      ["risk.source.B", "equal"],
    ]);
  });

  it("types equal, different, only-left and only-right rows", () => {
    const rows = align(
      [ok([item("risk.buy_risk", number(22)), item("risk.confidence", number(0.8)), item("risk.missing.audit", { type: "text", value: "high impact" })])],
      [ok([item("risk.buy_risk", number(48)), item("risk.confidence", number(0.8)), item("risk.source.Pools", { type: "text", value: "connected" })])],
    );
    const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));

    expect(byKey["risk.buy_risk"]).toMatchObject({ difference: "different", delta: { absolute: "26", higher: "right" }, reason: null });
    expect(byKey["risk.confidence"]).toMatchObject({ difference: "equal", delta: null });
    expect(byKey["risk.missing.audit"]).toMatchObject({ difference: "only_left", right: null });
    expect(byKey["risk.source.Pools"]).toMatchObject({ difference: "only_right", left: null });
    expect(byKey["risk.missing.audit"].reason).toContain("read for the same window");
  });

  it("marks a value from outside the window not comparable instead of diffing it", () => {
    const [row] = align([ok([item("risk.buy_risk", number(22))])], [ok([item("risk.buy_risk", number(48), { observedAt: STALE })])]);

    expect(row.difference).toBe("not_comparable");
    expect(row.delta).toBeNull();
    expect(row.left?.inWindow).toBe(true);
    expect(row.right?.inWindow).toBe(false);
    expect(row.reason).toContain("right value is outside the shared window");
  });

  it("does not report two equal values as equal when one is outside the window", () => {
    const [row] = align([ok([item("risk.buy_risk", number(22))])], [ok([item("risk.buy_risk", number(22), { observedAt: null })])]);

    expect(row.difference).toBe("not_comparable");
  });

  it("does not call an item one-sided when the other side's read is not wholly inside the window", () => {
    const rows = align(
      [ok([item("risk.buy_risk", number(22)), item("market.volume_24h_usd", number(5))])],
      [ok([item("risk.buy_risk", number(48), { observedAt: STALE })])],
    );
    const volume = rows.find((row) => row.key === "market.volume_24h_usd")!;

    expect(volume.difference).toBe("not_comparable");
    expect(volume.reason).toContain("absence there cannot be established");
  });

  it("marks one-sided rows not comparable when the other side failed, rather than only-left", () => {
    const failed: GroupOutcome = { group: "risk_report", status: "unavailable", code: "timeout", detail: "The read did not finish.", items: [] };
    const [row] = align([ok([item("risk.buy_risk", number(22))])], [failed]);

    expect(row.difference).toBe("not_comparable");
    expect(row.reason).toContain("right side could not be read for the shared window");
    expect(row.reason).toContain("The read did not finish.");
  });

  it("marks rows not comparable when the other side was skipped or absent", () => {
    const skipped: GroupOutcome = { group: "stellar-holders", status: "skipped", code: "unsupported_asset_form", detail: "Classic assets only.", items: [] };
    const holders = ok([item("holders.holder_accounts", number(4))], "stellar-holders");

    expect(align([holders], [skipped])[0]).toMatchObject({ difference: "not_comparable" });
    expect(align([holders], [])[0]).toMatchObject({ difference: "not_comparable" });
  });

  it("marks a read with a coverage gap not comparable", () => {
    const [row] = align(
      [ok([item("holders.holder_accounts", number(1_000), { coverageGap: "Holder paging was truncated." })], "stellar-holders")],
      [ok([item("holders.holder_accounts", number(40))], "stellar-holders")],
    );

    expect(row.difference).toBe("not_comparable");
    expect(row.reason).toContain("left read is incomplete");
  });

  it("accepts ledger-range evidence only over the shared range", () => {
    const shared = { fromLedger: 982_720, toLedger: 1_000_000 };
    const ranged = (value: number, ledgerRange: { fromLedger: number; toLedger: number }) =>
      ok([item("issuance.mint_operations", number(value), { basis: "ledger_range", observedAt: null, ledgerRange })], "issuance-ledger");

    expect(align([ranged(2, shared)], [ranged(1, shared)])[0]).toMatchObject({ difference: "different" });
    expect(align([ranged(2, shared)], [ranged(1, { fromLedger: 900_000, toLedger: 1_000_000 })])[0]).toMatchObject({
      difference: "not_comparable",
    });
  });

  it("orders rows deterministically: group, then reading order, then key", () => {
    const left = [
      ok([item("issuance.net_issued", number(1), { basis: "ledger_range", ledgerRange: { fromLedger: 982_720, toLedger: 1_000_000 } })], "issuance-ledger"),
      ok([item("risk.source.Zed", number(1)), item("risk.verdict", number(1)), item("market.volume_24h_usd", number(1)), item("risk.buy_risk", number(1))]),
    ];
    const first = align(left, left).map((row) => row.key);
    const second = align([...left].reverse(), [...left].reverse()).map((row) => row.key);

    expect(first).toEqual(["risk.buy_risk", "risk.verdict", "market.volume_24h_usd", "risk.source.Zed", "issuance.net_issued"]);
    expect(second).toEqual(first);
  });

  it("keeps the first of two items that share a key", () => {
    const rows = align([ok([item("risk.buy_risk", number(22)), item("risk.buy_risk", number(99))])], [ok([item("risk.buy_risk", number(22))])]);

    expect(rows).toHaveLength(1);
    expect(rows[0].difference).toBe("equal");
  });

  it("reports the age of each cell when the comparison finished", () => {
    const [row] = align([ok([item("risk.buy_risk", number(22))])], [ok([item("risk.buy_risk", number(22), { observedAt: "2026-12-01T11:50:20.000Z" })])]);

    expect(row.left?.ageSeconds).toBe(15);
    expect(row.right?.ageSeconds).toBe(600);
  });
});

describe("report derivation", () => {
  const sides = {
    left: side("left", [ok([item("risk.buy_risk", number(22)), item("risk.verdict", { type: "text", value: "watch" }, { observedAt: "2026-12-01T11:50:20.000Z" })])]),
    right: side("right", [ok([item("risk.buy_risk", number(22), { observedAt: STALE }), item("risk.confidence", number(1), { observedAt: null })])]),
  };

  it("measures data age per side", () => {
    expect(measureDataAge(sides.left, window, FINISHED_AT)).toEqual({
      stampedItems: 2,
      unstampedItems: 0,
      oldestObservedAt: "2026-12-01T11:50:20.000Z",
      newestObservedAt: INSIDE,
      oldestAgeSeconds: 600,
      newestAgeSeconds: 15,
      outsideWindow: 0,
    });
    expect(measureDataAge(sides.right, window, FINISHED_AT)).toMatchObject({
      stampedItems: 1,
      unstampedItems: 1,
      oldestAgeSeconds: 10_820,
      outsideWindow: 2,
    });
  });

  it("summarises coverage and never calls a partly non-comparable table complete", () => {
    const report = buildComparisonReport({ window, selectedWorkbenches: [], sides, generatedAt: FINISHED_AT });

    expect(report.coverage).toMatchObject({ state: "partial", rows: 3, notComparable: 3, onlyLeft: 0, equal: 0 });
    expect(report.windowStatement).toContain("one data window");
    expect(summarizeCoverage([]).state).toBe("empty");
  });
});
