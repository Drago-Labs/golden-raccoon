import { describe, expect, it } from "vitest";
import { TokenComparisonError } from "@/server/research/token-comparison/errors";
import { TOKEN_COMPARISON_SCHEMA_VERSION, tokenComparisonReportSchema, type ComparisonWindow } from "@/server/research/token-comparison/schema";
import { compareTokens } from "@/server/research/token-comparison/service";
import {
  AQUA,
  AQUA_INPUT,
  AS_OF,
  EVM_INPUT,
  EVM_TOKEN,
  FINISHED_AT,
  FULL_REQUEST,
  USDC,
  USDC_INPUT,
  fixtureDeps,
  recordedScan,
  rowOf,
  runFixtureComparison,
  shiftedScan,
  type IssuanceCall,
} from "./fixtures";

describe("compareTokens", () => {
  it("runs the risk report and the selected workbenches for both assets", async () => {
    const report = await runFixtureComparison();

    expect(report.schemaVersion).toBe(TOKEN_COMPARISON_SCHEMA_VERSION);
    expect(report.readOnly).toBe(true);
    expect(report.selectedWorkbenches).toEqual(["stellar-holders", "issuance-ledger"]);
    expect(report.sides.left.asset).toMatchObject({ symbol: "USDC", network: "stellar-testnet", identityKind: "stellar_classic" });
    expect(report.sides.right.asset).toMatchObject({ symbol: "AQUA" });
    expect(report.sides.left.groups.map((group) => [group.group, group.status])).toEqual([
      ["risk_report", "ok"],
      ["stellar-holders", "ok"],
      ["issuance-ledger", "ok"],
    ]);
    expect(report.coverage).toMatchObject({ state: "complete", notComparable: 0 });
    expect(() => tokenComparisonReportSchema.parse(report)).not.toThrow();
  });

  it("produces typed differences with numeric deltas and units", async () => {
    const report = await runFixtureComparison();

    expect(rowOf(report, "risk.buy_risk")).toMatchObject({
      difference: "different",
      unit: "points (0–100)",
      delta: { absolute: "26", higher: "right" },
    });
    expect(rowOf(report, "risk.confidence")).toMatchObject({ difference: "equal", delta: null });
    expect(rowOf(report, "risk.verdict")).toMatchObject({ difference: "different", delta: null });
    expect(rowOf(report, "risk.source.Stellar Horizon")).toMatchObject({ difference: "equal" });
    expect(rowOf(report, "risk.source.StellarExpert")).toMatchObject({ difference: "different" });
    expect(rowOf(report, "risk.source.Liquidity pools")).toMatchObject({ difference: "only_right", left: null });
    expect(rowOf(report, "risk.missing.holder distribution")).toMatchObject({ difference: "only_right" });
    expect(rowOf(report, "market.volume_24h_usd")).toMatchObject({ difference: "only_left", right: null });
    expect(rowOf(report, "market.liquidity_usd")).toMatchObject({ unit: "USD", delta: { absolute: "-900000", relativePercent: -75, higher: "left" } });
  });

  it("carries workbench evidence from the real workbench services", async () => {
    const report = await runFixtureComparison();

    expect(rowOf(report, "holders.issued_supply")).toMatchObject({
      left: { value: { type: "amount", value: "10000000000" } },
      right: { value: { type: "amount", value: "5000000000" } },
      delta: { absolute: "-5000000000", relativePercent: -50, higher: "left" },
    });
    expect(rowOf(report, "holders.holder_accounts")).toMatchObject({ delta: { absolute: "-2", higher: "left" } });
    expect(rowOf(report, "holders.top1_share")).toMatchObject({
      left: { value: { type: "number", value: 40 } },
      right: { value: { type: "number", value: 90 } },
      unit: "% of held supply",
    });
    expect(rowOf(report, "issuance.mint_operations")).toMatchObject({ left: { value: { value: 2 } }, right: { value: { value: 1 } } });
    expect(rowOf(report, "issuance.burn_operations")).toMatchObject({ left: { value: { value: 1 } }, right: { value: { value: 0 } } });
    expect(rowOf(report, "issuance.net_issued")).toMatchObject({
      left: { value: { type: "amount", value: "1200000000" } },
      right: { value: { type: "amount", value: "200000000" } },
      unit: "stroops",
    });
  });

  it("is deterministic: the same inputs give the same rows in the same order", async () => {
    const first = await runFixtureComparison();
    const second = await runFixtureComparison();

    expect(second).toEqual(first);
    expect(first.rows.map((row) => row.group)).toEqual([...first.rows.map((row) => row.group)].sort((a, b) => {
      const order = ["risk_report", "stellar-holders", "issuance-ledger"];
      return order.indexOf(a) - order.indexOf(b);
    }));
  });
});

describe("same data window for both assets", () => {
  it("fixes the window before either side is fetched and hands every read the identical window", async () => {
    const windows: Array<{ reader: string; window: ComparisonWindow }> = [];
    const report = await runFixtureComparison({ windows });

    expect(windows.map((entry) => entry.reader).sort()).toEqual([
      "issuance-ledger:AQUA",
      "issuance-ledger:USDC",
      `risk_report:${AQUA}`,
      `risk_report:${USDC}`,
      "stellar-holders:AQUA",
      "stellar-holders:USDC",
    ]);

    // One object, not six equal ones: no read can have been given its own window.
    for (const entry of windows) {
      expect(entry.window).toBe(windows[0].window);
      expect(Object.isFrozen(entry.window)).toBe(true);
    }

    expect(report.window).toEqual(windows[0].window);
    expect(report.window.asOf).toBe(AS_OF);
    expect(report.generatedAt).toBe(FINISHED_AT);
  });

  it("gives both sides of a ledger-history workbench the identical ledger range", async () => {
    const calls: IssuanceCall[] = [];
    const report = await runFixtureComparison({ issuance: { calls } });

    expect(calls).toEqual([
      { asset: USDC, fromLedger: 982_720, toLedger: 1_000_000 },
      { asset: AQUA, fromLedger: 982_720, toLedger: 1_000_000 },
    ]);
    expect(report.window.ledgerRange).toMatchObject({ fromLedger: 982_720, toLedger: 1_000_000, network: "stellar-testnet" });
  });

  it("reads the latest ledger once, however many reads use it", async () => {
    let reads = 0;

    await runFixtureComparison({
      ledger: async () => {
        reads += 1;
        return { network: "stellar-testnet", sequence: 1_000_000, closedAt: null };
      },
    });

    expect(reads).toBe(1);
  });

  it("states the window in the response", async () => {
    const report = await runFixtureComparison();

    expect(report.windowStatement).toContain("one data window");
    expect(report.windowStatement).toContain(report.window.opensAt);
    expect(report.windowStatement).toContain("ledgers 982720–1000000");
  });

  it("marks a stale side not comparable instead of diffing it against fresh data", async () => {
    // One hour old: outside the default 15 minute window.
    const report = await runFixtureComparison({ scans: { [AQUA]: () => shiftedScan(AQUA, -3_600) } });
    const riskRows = report.rows.filter((row) => row.group === "risk_report");

    expect(riskRows.length).toBeGreaterThan(0);
    expect(riskRows.every((row) => row.difference === "not_comparable")).toBe(true);
    expect(rowOf(report, "risk.buy_risk")).toMatchObject({ delta: null, left: { inWindow: true }, right: { inWindow: false } });
    expect(rowOf(report, "risk.buy_risk").reason).toContain("before the shared window opened");
    expect(report.dataAge.right.outsideWindow).toBeGreaterThan(0);
    expect(report.dataAge.left.outsideWindow).toBe(0);
    expect(report.coverage.state).toBe("partial");
    // The workbench rows were read inside the window and are unaffected.
    expect(rowOf(report, "holders.issued_supply").difference).toBe("different");
  });

  it("compares the same stale side once the caller widens the window for both", async () => {
    const report = await runFixtureComparison(
      { scans: { [AQUA]: () => shiftedScan(AQUA, -3_600) } },
      { ...FULL_REQUEST, maxDataAgeSeconds: 7_200 },
    );

    expect(rowOf(report, "risk.buy_risk")).toMatchObject({ difference: "different", right: { inWindow: true } });
    expect(report.window.maxDataAgeSeconds).toBe(7_200);
  });

  it("marks only the stale source row when one cached source is older than the window", async () => {
    const scan = recordedScan(AQUA);

    scan.riskReport!.sources[1] = { ...scan.riskReport!.sources[1], checkedAt: "2026-12-01T10:00:00.000Z" };

    const report = await runFixtureComparison({ scans: { [AQUA]: () => scan } });

    expect(rowOf(report, "risk.source.Stellar Horizon").difference).toBe("not_comparable");
    expect(rowOf(report, "risk.source.StellarExpert").difference).toBe("different");
    expect(rowOf(report, "risk.buy_risk").difference).toBe("different");
  });

  it("marks workbench evidence observed outside the window not comparable", async () => {
    const report = await runFixtureComparison({ holders: { [AQUA]: { ledgerClosedAt: "2026-12-01T08:00:00Z" } } });

    expect(rowOf(report, "holders.issued_supply")).toMatchObject({ difference: "not_comparable", delta: null });
    expect(rowOf(report, "risk.buy_risk").difference).toBe("different");
  });

  it("marks workbench evidence without an observation time not comparable", async () => {
    const report = await runFixtureComparison({ holders: { [USDC]: { ledgerClosedAt: null } } });

    expect(rowOf(report, "holders.holder_accounts").difference).toBe("not_comparable");
    expect(rowOf(report, "holders.holder_accounts").reason).toContain("no observation time");
  });

  it("marks incomplete reads not comparable", async () => {
    const report = await runFixtureComparison({ holders: { [AQUA]: { poolsTruncated: true } }, issuance: { truncated: [USDC] } });

    expect(rowOf(report, "holders.holder_accounts").difference).toBe("not_comparable");
    // Issued supply does not depend on paging and stays comparable.
    expect(rowOf(report, "holders.issued_supply").difference).toBe("different");
    expect(rowOf(report, "issuance.net_issued")).toMatchObject({ difference: "not_comparable", delta: null });
    expect(rowOf(report, "issuance.net_issued").reason).toContain("left read is incomplete");
  });

  it("runs no ledger-history read when the latest ledger cannot be fixed", async () => {
    const calls: IssuanceCall[] = [];
    const report = await runFixtureComparison({
      issuance: { calls },
      ledger: async () => {
        throw new Error("Horizon down");
      },
    });

    expect(calls).toEqual([]);
    expect(report.window.ledgerRange).toBeNull();
    expect(report.window.ledgerRangeDetail).toContain("could not be read");
    expect(report.rows.some((row) => row.group === "issuance-ledger")).toBe(false);
    expect(report.sides.left.groups.find((group) => group.group === "issuance-ledger")).toMatchObject({
      status: "skipped",
      code: "no_shared_ledger_range",
    });
    expect(rowOf(report, "holders.issued_supply").difference).toBe("different");
  });

  it("fixes no ledger range across two Stellar networks", async () => {
    const report = await compareTokens(
      { left: USDC_INPUT, right: { query: AQUA, chain: "stellar-pubnet" }, workbenches: ["issuance-ledger"] },
      fixtureDeps(),
    );

    expect(report.window.ledgerRange).toBeNull();
    expect(report.window.ledgerRangeDetail).toContain("different Stellar networks");
    expect(report.rows.some((row) => row.group === "issuance-ledger")).toBe(false);
  });
});

describe("per-side failure isolation", () => {
  it("keeps the other side and its evidence when one risk report throws", async () => {
    const report = await runFixtureComparison({
      scans: {
        [AQUA]: () => {
          throw new Error("provider exploded: secret-internal-detail");
        },
      },
    });

    expect(report.sides.left.groups[0]).toMatchObject({ status: "ok" });
    expect(report.sides.right.groups[0]).toMatchObject({ status: "unavailable", code: "read_failed" });
    expect(JSON.stringify(report)).not.toContain("secret-internal-detail");
    expect(report.sides.right.asset).toBeNull();
    expect(rowOf(report, "risk.buy_risk")).toMatchObject({ difference: "not_comparable", right: null, left: { value: { value: 22 } } });
    // The right side's workbenches still ran.
    expect(rowOf(report, "holders.issued_supply").difference).toBe("different");
  });

  it("isolates a workbench failure to that workbench on that side", async () => {
    const report = await runFixtureComparison({ holders: { [USDC]: { failure: "Horizon responded with HTTP 503." } }, issuance: { unavailable: [AQUA] } });

    expect(report.sides.left.groups.find((group) => group.group === "stellar-holders")).toMatchObject({ status: "unavailable" });
    expect(report.sides.right.groups.find((group) => group.group === "stellar-holders")).toMatchObject({ status: "ok" });
    expect(report.sides.right.groups.find((group) => group.group === "issuance-ledger")).toMatchObject({ status: "unavailable" });
    expect(rowOf(report, "holders.issued_supply")).toMatchObject({ difference: "not_comparable", left: null });
    expect(rowOf(report, "issuance.mint_operations")).toMatchObject({ difference: "not_comparable", right: null });
    expect(rowOf(report, "risk.buy_risk").difference).toBe("different");
  });

  it("abandons a read that exceeds the timeout without failing the comparison", async () => {
    const report = await runFixtureComparison({
      readTimeoutMs: 20,
      scans: { [AQUA]: () => new Promise(() => undefined) },
    });

    expect(report.sides.right.groups[0]).toMatchObject({ status: "unavailable", code: "timeout" });
    expect(report.sides.left.groups[0].status).toBe("ok");
  });

  it("reports an unresolved input on its own side", async () => {
    const unresolved = recordedScan(AQUA);

    unresolved.normalizedInput = { query: "nonsense", chain: "unknown", source: "unresolved" };

    const report = await runFixtureComparison({ scans: { [AQUA]: () => unresolved } });

    expect(report.sides.right.groups[0]).toMatchObject({ status: "unavailable", code: "unresolved_asset" });
    expect(report.sides.left.groups[0].status).toBe("ok");
  });

  it("returns an empty comparison, not an error, when both sides fail", async () => {
    const fail = () => {
      throw new Error("down");
    };
    const report = await runFixtureComparison({ scans: { [USDC]: fail, [AQUA]: fail } }, { left: USDC_INPUT, right: AQUA_INPUT });

    expect(report.rows).toEqual([]);
    expect(report.coverage.state).toBe("empty");
  });
});

describe("workbench eligibility", () => {
  it("compares the risk report across chains and skips workbenches for a non-classic asset", async () => {
    const report = await compareTokens({ left: USDC_INPUT, right: EVM_INPUT, workbenches: ["stellar-holders", "issuance-ledger"] }, fixtureDeps());

    expect(report.sides.right.asset).toMatchObject({ chainFamily: "evm", network: "base", canonicalId: EVM_TOKEN });
    expect(rowOf(report, "risk.buy_risk")).toMatchObject({ difference: "different", delta: { absolute: "39" } });
    expect(report.sides.right.groups.find((group) => group.group === "stellar-holders")).toMatchObject({
      status: "skipped",
      code: "unsupported_asset_form",
    });
    expect(rowOf(report, "holders.issued_supply")).toMatchObject({ difference: "not_comparable", right: null });
    expect(report.window.ledgerRange).toBeNull();
    expect(report.rows.some((row) => row.group === "issuance-ledger")).toBe(false);
  });

  it("runs only the risk report when no workbench is selected", async () => {
    const windows: Array<{ reader: string; window: ComparisonWindow }> = [];
    const report = await runFixtureComparison({ windows }, { left: USDC_INPUT, right: AQUA_INPUT });

    expect(windows).toHaveLength(2);
    expect(report.rows.every((row) => row.group === "risk_report")).toBe(true);
    expect(report.window.ledgerRangeDetail).toBe("No ledger-history workbench was selected.");
  });

  it("rejects two inputs that resolve to the same asset", async () => {
    const promise = compareTokens(
      { left: USDC_INPUT, right: { query: "https://stellar.expert/explorer/testnet/asset/SOMETHING", chain: "stellar-testnet" } },
      fixtureDeps({ scans: { "https://stellar.expert/explorer/testnet/asset/SOMETHING": () => recordedScan(USDC) } }),
    );

    await expect(promise).rejects.toBeInstanceOf(TokenComparisonError);
    await expect(promise).rejects.toMatchObject({ code: "same_asset", status: 422 });
  });

  it("rejects an invalid request before any read", async () => {
    const windows: Array<{ reader: string; window: ComparisonWindow }> = [];

    await expect(runFixtureComparison({ windows }, { left: USDC_INPUT, right: USDC_INPUT })).rejects.toMatchObject({ code: "identical_inputs" });
    expect(windows).toEqual([]);
  });
});
