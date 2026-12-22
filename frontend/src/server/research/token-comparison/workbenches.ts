/**
 * The workbenches a comparison can run, and how each is read for one side.
 *
 * A workbench is selectable here only if it meets all three conditions:
 *
 * 1. Its whole input is one asset (plus, at most, a network and a ledger
 *    range). Workbenches that need a wallet session, a transaction, a domain,
 *    or caller-supplied observations have no meaningful "same input, other
 *    asset" form.
 * 2. It reports when its evidence was observed — a ledger close time, or the
 *    ledger range it read — so the evidence can be placed in the shared
 *    window. A workbench that cannot say this cannot be proven to be inside it.
 * 3. It exposes values that mean the same thing for any two assets.
 *
 * Two workbenches pass today, both for classic Stellar assets:
 *
 * - `stellar-holders`: a point-in-time read stamped with a ledger close time.
 * - `issuance-ledger`: a ledger-history read that takes the ledger range as
 *   input, so both sides are given the identical range.
 *
 * Each adapter calls the workbench's own service. Nothing is re-implemented.
 */
import { IssuanceLedgerError, reconcileIssuance } from "@/server/research/issuance-ledger";
import type { IssuanceDeps } from "@/server/research/issuance-ledger/service";
import { HolderDistributionError, measureHolderDistribution } from "@/server/research/stellar-holders";
import { createHorizonHolderReader } from "@/server/research/stellar-holders/holderReader";
import type { ExactRatio, HolderDistributionReader } from "@/server/research/stellar-holders/schema";
import type { ClassicAssetRef } from "./assetInput";
import { SELECTABLE_WORKBENCHES, type WorkbenchDescriptor } from "./workbenchCatalog";
import type { ComparisonWindow, EvidenceItem, EvidenceValue, GroupOutcome, WorkbenchId } from "./schema";

export type WorkbenchRead =
  | { status: "ok"; items: EvidenceItem[] }
  | { status: "unavailable"; code: string; detail: string };

export type WorkbenchAdapter = WorkbenchDescriptor & {
  read(asset: ClassicAssetRef, window: ComparisonWindow): Promise<WorkbenchRead>;
};

// `BigInt()` rather than literals: the project's TypeScript target predates BigInt literals.
const ZERO = BigInt(0);
const PERCENT_SCALE = BigInt(1_000_000);

function descriptor(id: WorkbenchId): WorkbenchDescriptor {
  return SELECTABLE_WORKBENCHES.find((entry) => entry.id === id)!;
}

function normalizeTimestamp(value: string | null | undefined): string | null {
  if (!value) return null;

  const parsed = Date.parse(value);

  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

/** An exact ratio as a percentage with four decimals. Null when the ratio is undefined. */
function percentOf(ratio: ExactRatio): number | null {
  const denominator = BigInt(ratio.denominator);

  if (denominator === ZERO) return null;

  return Number((BigInt(ratio.numerator) * PERCENT_SCALE) / denominator) / 10_000;
}

// ─── stellar-holders ─────────────────────────────────────────────────────

export function createStellarHoldersWorkbench(reader?: HolderDistributionReader): WorkbenchAdapter {
  return {
    ...descriptor("stellar-holders"),
    async read(asset) {
      let report;

      try {
        report = await measureHolderDistribution(
          { asset: `${asset.code}:${asset.issuer}`, network: asset.network },
          reader ?? createHorizonHolderReader(),
        );
      } catch (error) {
        if (error instanceof HolderDistributionError) {
          return { status: "unavailable", code: error.code, detail: error.message };
        }

        throw error;
      }

      if (report.state === "unavailable" || !report.supply) {
        return {
          status: "unavailable",
          code: report.error?.code ?? "provider_unavailable",
          detail: report.error?.message ?? "The holder distribution could not be read.",
        };
      }

      const observedAt = normalizeTimestamp(report.ledgerClosedAt);
      const truncated = report.coverage.truncated
        ? "Holder paging was truncated, so the count and shares describe only the holders that were read."
        : null;
      const build = (key: string, label: string, value: EvidenceValue, unit: string | null, coverageGap: string | null): EvidenceItem => ({
        key,
        label,
        value,
        unit,
        basis: "instant",
        observedAt,
        ledgerRange: null,
        coverageGap,
      });
      const items: EvidenceItem[] = [
        build("holders.issued_supply", "Issued supply", { type: "amount", value: report.supply.issuedBaseUnits }, "base units (10⁻⁷)", null),
        build("holders.coverage", "Holder coverage", { type: "text", value: report.coverage.state }, null, null),
      ];
      const accounts = report.concentration?.accounts;

      if (accounts) {
        items.push(build("holders.holder_accounts", "Holder accounts", { type: "number", value: accounts.holderCount }, "accounts", truncated));

        for (const top of [1, 10] as const) {
          const share = accounts.topShares.find((entry) => entry.n === top);
          const percent = accounts.defined && share ? percentOf(share.share) : null;

          if (percent !== null) {
            items.push(
              build(`holders.top${top}_share`, `Top ${top} holder share`, { type: "number", value: percent }, "% of held supply", truncated),
            );
          }
        }
      }

      return { status: "ok", items };
    },
  };
}

// ─── issuance-ledger ─────────────────────────────────────────────────────

export function createIssuanceLedgerWorkbench(deps?: IssuanceDeps): WorkbenchAdapter {
  return {
    ...descriptor("issuance-ledger"),
    async read(asset, window) {
      const range = window.ledgerRange;

      // The service never calls this adapter without a range; the guard keeps
      // the adapter from inventing one of its own if it ever were.
      if (!range || range.network !== asset.network) {
        return { status: "unavailable", code: "no_shared_ledger_range", detail: "No shared ledger range was fixed for this asset's network." };
      }

      let report;

      try {
        const request = {
          assetCode: asset.code,
          issuer: asset.issuer,
          network: asset.network,
          fromLedger: range.fromLedger,
          toLedger: range.toLedger,
        };

        report = deps ? await reconcileIssuance(request, deps) : await reconcileIssuance(request);
      } catch (error) {
        if (error instanceof IssuanceLedgerError) {
          return { status: "unavailable", code: error.code, detail: error.message };
        }

        throw error;
      }

      if (report.state === "unavailable") {
        return { status: "unavailable", code: "provider_unavailable", detail: report.coverageNotice };
      }

      const gap = report.historyTruncated
        ? "Operation history was truncated inside the ledger range, so the totals do not cover the whole range."
        : null;
      const readRange = { fromLedger: report.fromLedger, toLedger: report.toLedger };
      const build = (key: string, label: string, value: EvidenceValue, unit: string): EvidenceItem => ({
        key,
        label,
        value,
        unit,
        basis: "ledger_range",
        observedAt: range.anchorClosedAt,
        ledgerRange: readRange,
        coverageGap: gap,
      });
      const count = (kind: "mint" | "burn") => report.operations.filter((operation) => operation.kind === kind).length;
      const net = report.operations.reduce((total, operation) => total + BigInt(operation.amountStroops), ZERO);

      return {
        status: "ok",
        items: [
          build("issuance.mint_operations", "Mint operations in range", { type: "number", value: count("mint") }, "operations"),
          build("issuance.burn_operations", "Burn operations in range", { type: "number", value: count("burn") }, "operations"),
          build("issuance.net_issued", "Net issued in range", { type: "amount", value: net.toString() }, "stroops"),
        ],
      };
    },
  };
}

export function createProductionWorkbenches(): Record<WorkbenchId, WorkbenchAdapter> {
  return {
    "stellar-holders": createStellarHoldersWorkbench(),
    "issuance-ledger": createIssuanceLedgerWorkbench(),
  };
}

/** Outcome for a side the workbench was never run for. */
export function skippedOutcome(group: WorkbenchId, code: string, detail: string): GroupOutcome {
  return { group, status: "skipped", code, detail, items: [] };
}
