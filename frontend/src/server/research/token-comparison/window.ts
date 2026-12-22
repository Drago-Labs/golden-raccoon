/**
 * The shared data window.
 *
 * The acceptance criterion of this feature is that differences are computed
 * from the same data window for both assets. Neither the risk report nor the
 * workbenches can be asked for data "as of" a past instant, so the guarantee is
 * built the other way round:
 *
 * 1. `openWindow` fixes the window once, before either side is fetched.
 * 2. Both sides are handed that one frozen object.
 * 3. `isInsideWindow` is applied to every evidence item afterwards. An item
 *    stamped outside the window, or read over a different ledger range, is
 *    never diffed.
 *
 * Nothing in this module reads a clock or a provider: the as-of instant and
 * the ledger anchor are passed in.
 */
import { TOKEN_COMPARISON_LIMITS } from "./limits";
import type { ComparisonWindow, EvidenceItem, LedgerRange } from "./schema";

export type LedgerAnchor = {
  network: LedgerRange["network"];
  /** Latest closed ledger when the window was fixed. */
  sequence: number;
  closedAt: string | null;
};

export type LedgerResolution =
  | { anchor: LedgerAnchor; lookback: number }
  | { anchor: null; detail: string };

function iso(milliseconds: number): string {
  return new Date(milliseconds).toISOString();
}

export function ledgerRangeFrom(anchor: LedgerAnchor, lookback: number): LedgerRange {
  const closedAt = anchor.closedAt && Number.isFinite(Date.parse(anchor.closedAt)) ? iso(Date.parse(anchor.closedAt)) : null;

  return {
    network: anchor.network,
    fromLedger: Math.max(1, anchor.sequence - lookback),
    toLedger: anchor.sequence,
    anchorClosedAt: closedAt,
  };
}

export function openWindow(asOf: Date, maxDataAgeSeconds: number, ledger: LedgerResolution): ComparisonWindow {
  const asOfMs = asOf.getTime();
  const budget = TOKEN_COMPARISON_LIMITS.collectionBudgetSeconds;

  const window: ComparisonWindow = {
    asOf: iso(asOfMs),
    opensAt: iso(asOfMs - maxDataAgeSeconds * 1_000),
    closesAt: iso(asOfMs + budget * 1_000),
    maxDataAgeSeconds,
    collectionBudgetSeconds: budget,
    ledgerRange: ledger.anchor ? ledgerRangeFrom(ledger.anchor, ledger.lookback) : null,
    ledgerRangeDetail: ledger.anchor ? null : ledger.detail,
  };

  // Frozen so that a reader cannot widen the window for its own side.
  if (window.ledgerRange) Object.freeze(window.ledgerRange);

  return Object.freeze(window);
}

/**
 * True when the window's own fields agree with each other. A saved comparison
 * is rejected when they do not, so a stored window cannot claim bounds it was
 * never opened with.
 */
export function isConsistentWindow(window: ComparisonWindow): boolean {
  const asOf = Date.parse(window.asOf);

  if (!Number.isFinite(asOf)) return false;
  if (Date.parse(window.opensAt) !== asOf - window.maxDataAgeSeconds * 1_000) return false;
  if (Date.parse(window.closesAt) !== asOf + window.collectionBudgetSeconds * 1_000) return false;
  if (window.ledgerRange && window.ledgerRange.fromLedger > window.ledgerRange.toLedger) return false;

  return true;
}

export type WindowCheck = { inside: true } | { inside: false; reason: string };

/** Decides whether one evidence item belongs to the shared window. */
export function isInsideWindow(item: Pick<EvidenceItem, "basis" | "observedAt" | "ledgerRange">, window: ComparisonWindow): WindowCheck {
  if (item.basis === "ledger_range") {
    if (!window.ledgerRange) {
      return { inside: false, reason: "the comparison has no shared ledger range" };
    }

    if (
      !item.ledgerRange ||
      item.ledgerRange.fromLedger !== window.ledgerRange.fromLedger ||
      item.ledgerRange.toLedger !== window.ledgerRange.toLedger
    ) {
      const read = item.ledgerRange ? `ledgers ${item.ledgerRange.fromLedger}–${item.ledgerRange.toLedger}` : "an unknown ledger range";

      return {
        inside: false,
        reason: `it was read over ${read}, not the shared range ${window.ledgerRange.fromLedger}–${window.ledgerRange.toLedger}`,
      };
    }

    return { inside: true };
  }

  if (!item.observedAt) {
    return { inside: false, reason: "it carries no observation time, so it cannot be placed in the shared window" };
  }

  const observed = Date.parse(item.observedAt);

  if (!Number.isFinite(observed)) {
    return { inside: false, reason: "its observation time is unreadable" };
  }

  if (observed < Date.parse(window.opensAt)) {
    return { inside: false, reason: `it was observed at ${item.observedAt}, before the shared window opened (${window.opensAt})` };
  }

  if (observed > Date.parse(window.closesAt)) {
    return { inside: false, reason: `it was observed at ${item.observedAt}, after the shared window closed (${window.closesAt})` };
  }

  return { inside: true };
}

/** The window in words. This sentence is what the UI shows next to the differences. */
export function describeWindow(window: ComparisonWindow): string {
  const time =
    `Both assets were compared against one data window, fixed at ${window.asOf} before either side was fetched: ` +
    `only evidence observed between ${window.opensAt} and ${window.closesAt} ` +
    `(at most ${window.maxDataAgeSeconds} seconds old when the window was fixed) is compared.`;

  const ledger = window.ledgerRange
    ? ` Ledger history was read for both assets over the same range, ledgers ${window.ledgerRange.fromLedger}–${window.ledgerRange.toLedger} on ${window.ledgerRange.network}.`
    : window.ledgerRangeDetail
      ? ` No ledger range applies: ${window.ledgerRangeDetail}`
      : "";

  return `${time}${ledger} A value from outside this window is marked not comparable, never diffed.`;
}
