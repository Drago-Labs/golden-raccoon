/**
 * Public entry point for the side-by-side comparison of two assets.
 *
 * `compareTokens` runs the risk report, and the selected workbenches, for two
 * different assets and returns one aligned table. The order of operations is
 * the feature:
 *
 * 1. Validate the request (no provider is called).
 * 2. Fix the data window — the as-of instant and, when a ledger-history
 *    workbench is selected, the ledger range — once, for both sides.
 * 3. Read both sides against that one window, a bounded number at a time. A
 *    failed or slow read is recorded on its own side and stops nothing else.
 * 4. Build the report. Rows whose evidence is outside the window, incomplete,
 *    or missing because a side failed are `not_comparable`.
 *
 * It is read-only: it stores nothing, and it does not re-score either asset.
 */
import type { TokenScanResult } from "@/server/types";
import { classicAssetFor, parseComparisonRequest, type ClassicAssetRef } from "./assetInput";
import { runBounded, settle } from "./concurrency";
import { TokenComparisonError } from "./errors";
import { createHorizonLedgerClock, type LedgerClock } from "./ledgerClock";
import { TOKEN_COMPARISON_LIMITS } from "./limits";
import { buildComparisonReport } from "./report";
import { riskEvidenceFromScan, type RiskSideEvidence } from "./riskEvidence";
import {
  COMPARISON_SIDES,
  type AssetInput,
  type ComparisonSide,
  type ComparisonWindow,
  type EvidenceGroup,
  type GroupOutcome,
  type SideReport,
  type TokenComparisonReport,
  type TokenComparisonRequest,
  type WorkbenchId,
} from "./schema";
import { createProductionWorkbenches, skippedOutcome, type WorkbenchAdapter } from "./workbenches";
import { openWindow, type LedgerResolution } from "./window";

export type TokenComparisonDeps = {
  now: () => Date;
  /** Runs the risk report for one input. It receives the shared window; it never gets to choose one. */
  runRiskReport: (input: AssetInput, window: ComparisonWindow) => Promise<TokenScanResult>;
  readLatestLedger: LedgerClock;
  workbenches: Record<WorkbenchId, WorkbenchAdapter>;
  readTimeoutMs?: number;
};

export function createProductionDeps(): TokenComparisonDeps {
  return {
    now: () => new Date(),
    // No wallet is passed: a comparison is about the two assets, and nothing
    // wallet-specific may reach a result that can be saved and shared.
    // The scan is imported on first use: it sits behind the `server-only`
    // boundary, and nothing that merely builds a report should pull it in.
    runRiskReport: async (input) => {
      const { runTokenScan } = await import("@/server/scan/tokenScan");

      return runTokenScan(input.query, input.chain);
    },
    readLatestLedger: createHorizonLedgerClock(),
    workbenches: createProductionWorkbenches(),
  };
}

type Classics = Record<ComparisonSide, ClassicAssetRef | null>;

async function resolveLedger(request: TokenComparisonRequest, classics: Classics, deps: TokenComparisonDeps): Promise<LedgerResolution> {
  const needed = request.workbenches.some((id) => deps.workbenches[id].basis === "ledger_range");

  if (!needed) return { anchor: null, detail: "No ledger-history workbench was selected." };

  if (!classics.left || !classics.right) {
    return { anchor: null, detail: "A shared ledger range needs both inputs to be classic Stellar assets (CODE:ISSUER)." };
  }

  if (classics.left.network !== classics.right.network) {
    return {
      anchor: null,
      detail: `The two assets are on different Stellar networks (${classics.left.network} and ${classics.right.network}), so no single ledger range covers both.`,
    };
  }

  const network = classics.left.network;
  const anchor = await settle(() => deps.readLatestLedger(network), TOKEN_COMPARISON_LIMITS.ledgerClockTimeoutMs * 2);

  if (!anchor.ok || !Number.isInteger(anchor.value.sequence) || anchor.value.sequence < 1) {
    return { anchor: null, detail: `The latest ledger of ${network} could not be read, so no ledger range could be fixed.` };
  }

  return { anchor: { ...anchor.value, network }, lookback: request.ledgerLookback };
}

function failedOutcome(group: EvidenceGroup, timedOut: boolean, timeoutMs: number): GroupOutcome {
  return {
    group,
    status: "unavailable",
    code: timedOut ? "timeout" : "read_failed",
    detail: timedOut
      ? `The read did not finish within ${Math.round(timeoutMs / 1_000)} seconds.`
      : "The read failed before it returned any evidence.",
    items: [],
  };
}

type ReadResult =
  | { side: ComparisonSide; group: "risk_report"; risk: RiskSideEvidence }
  | { side: ComparisonSide; group: WorkbenchId; outcome: GroupOutcome };

export async function compareTokens(input: unknown, deps: TokenComparisonDeps = createProductionDeps()): Promise<TokenComparisonReport> {
  const request = parseComparisonRequest(input);
  const inputs: Record<ComparisonSide, AssetInput> = { left: request.left, right: request.right };
  const classics: Classics = { left: classicAssetFor(request.left), right: classicAssetFor(request.right) };
  const timeoutMs = deps.readTimeoutMs ?? TOKEN_COMPARISON_LIMITS.readTimeoutMs;

  // The window is fixed here. Nothing below this line can change it, and
  // neither side has been fetched yet.
  const asOf = deps.now();
  const window = openWindow(asOf, request.maxDataAgeSeconds, await resolveLedger(request, classics, deps));

  const tasks: Array<() => Promise<ReadResult>> = [];

  // Left and right of the same group are queued next to each other, so with
  // two reads in flight a pair is fetched at the same time.
  for (const group of ["risk_report", ...request.workbenches] as const) {
    for (const side of COMPARISON_SIDES) {
      if (group === "risk_report") {
        tasks.push(async () => {
          const read = await settle(() => deps.runRiskReport(inputs[side], window), timeoutMs);

          if (!read.ok) {
            return { side, group, risk: { outcome: failedOutcome(group, read.timedOut, timeoutMs), asset: null, topReasons: [] } };
          }

          return { side, group, risk: riskEvidenceFromScan(read.value) };
        });
        continue;
      }

      const adapter = deps.workbenches[group];
      const asset = classics[side];

      tasks.push(async () => {
        if (!asset) {
          return {
            side,
            group,
            outcome: skippedOutcome(group, "unsupported_asset_form", `${adapter.label} accepts classic Stellar assets (CODE:ISSUER) only.`),
          };
        }

        if (adapter.basis === "ledger_range" && !window.ledgerRange) {
          return {
            side,
            group,
            outcome: skippedOutcome(group, "no_shared_ledger_range", window.ledgerRangeDetail ?? "No shared ledger range was fixed."),
          };
        }

        const read = await settle(() => adapter.read(asset, window), timeoutMs);

        if (!read.ok) return { side, group, outcome: failedOutcome(group, read.timedOut, timeoutMs) };

        if (read.value.status === "unavailable") {
          return {
            side,
            group,
            outcome: { group, status: "unavailable", code: read.value.code, detail: read.value.detail.slice(0, 400), items: [] },
          };
        }

        return {
          side,
          group,
          outcome: {
            group,
            status: "ok",
            code: null,
            detail: null,
            items: read.value.items.slice(0, TOKEN_COMPARISON_LIMITS.maxItemsPerGroup),
          },
        };
      });
    }
  }

  const results = await runBounded(tasks, TOKEN_COMPARISON_LIMITS.maxConcurrentReads);

  function assemble(side: ComparisonSide): SideReport {
    const own = results.filter((result) => result.side === side);
    const risk = own.find((result): result is Extract<ReadResult, { group: "risk_report" }> => result.group === "risk_report")!.risk;

    return {
      side,
      input: { query: inputs[side].query, chain: inputs[side].chain ?? null },
      asset: risk.asset,
      topReasons: risk.topReasons,
      groups: own.map((result) => (result.group === "risk_report" ? result.risk.outcome : result.outcome)),
    };
  }

  const sides = { left: assemble("left"), right: assemble("right") };

  // Two different inputs can still resolve to one asset (an address and its
  // DexScreener page, for example). That is not a comparison of two assets.
  if (sides.left.asset && sides.right.asset && sides.left.asset.identityKey === sides.right.asset.identityKey) {
    throw new TokenComparisonError(
      "same_asset",
      `Both inputs resolve to the same asset (${sides.left.asset.identityKey}). Choose two different assets.`,
    );
  }

  return buildComparisonReport({
    window,
    selectedWorkbenches: request.workbenches,
    sides,
    generatedAt: deps.now().toISOString(),
  });
}

export { TokenComparisonError } from "./errors";
export type { TokenComparisonReport } from "./schema";
