/**
 * Aligns the evidence of the two sides into one table and types every row.
 *
 * Rows are keyed by evidence item, never by position: the same provider can
 * list its sources in a different order for two assets. The order of the
 * output is a function of the keys alone, so the same evidence always yields
 * the same table.
 *
 * The typing rule that matters is the order of the checks. A row is only
 * `equal`, `different`, `only_left` or `only_right` once both sides are known
 * to have answered for the shared window. Anything short of that — a value
 * from outside the window, a read with a coverage gap, a side that failed — is
 * `not_comparable`, with the reason in words.
 */
import { diffValues } from "./difference";
import {
  COMPARISON_SIDES,
  EVIDENCE_GROUPS,
  type ComparisonSide,
  type ComparisonWindow,
  type EvidenceCell,
  type EvidenceGroup,
  type EvidenceItem,
  type EvidenceRow,
  type GroupOutcome,
  type SideReport,
} from "./schema";
import { isInsideWindow } from "./window";

/** Fixed items first, in reading order; open-ended families (sources, markers) after them. */
const KEY_ORDER = [
  "risk.buy_risk",
  "risk.confidence",
  "risk.verdict",
  "risk.sources_connected",
  "market.",
  "risk.source.",
  "risk.missing.",
  "holders.issued_supply",
  "holders.holder_accounts",
  "holders.top1_share",
  "holders.top10_share",
  "holders.coverage",
  "issuance.mint_operations",
  "issuance.burn_operations",
  "issuance.net_issued",
] as const;

function keyRank(key: string): number {
  const rank = KEY_ORDER.findIndex((prefix) => (prefix.endsWith(".") ? key.startsWith(prefix) : key === prefix));

  return rank === -1 ? KEY_ORDER.length : rank;
}

function compareCodePoints(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function ageSeconds(observedAt: string | null, measuredAt: number): number | null {
  if (!observedAt) return null;

  const observed = Date.parse(observedAt);

  return Number.isFinite(observed) ? Math.round((measuredAt - observed) / 1_000) : null;
}

type Placed = { item: EvidenceItem; cell: EvidenceCell; outsideReason: string | null };

function place(item: EvidenceItem, window: ComparisonWindow, measuredAt: number): Placed {
  const check = isInsideWindow(item, window);

  return {
    item,
    cell: {
      value: item.value,
      observedAt: item.observedAt,
      ageSeconds: ageSeconds(item.observedAt, measuredAt),
      inWindow: check.inside,
      coverageGap: item.coverageGap,
    },
    outsideReason: check.inside ? null : check.reason,
  };
}

function indexGroup(outcome: GroupOutcome | undefined, window: ComparisonWindow, measuredAt: number): Map<string, Placed> {
  const index = new Map<string, Placed>();

  for (const item of outcome?.items ?? []) {
    // First occurrence wins. A read that lists one key twice is not merged:
    // picking a value arbitrarily would invent a number neither row carried.
    if (!index.has(item.key)) index.set(item.key, place(item, window, measuredAt));
  }

  return index;
}

const SIDE_NAME: Record<ComparisonSide, string> = { left: "left", right: "right" };

function missingSideReason(side: ComparisonSide, outcome: GroupOutcome | undefined): string {
  const name = SIDE_NAME[side];

  if (!outcome) return `The ${name} side was not read for this group.`;

  if (outcome.status === "skipped") {
    return `The ${name} side was not read: ${outcome.detail ?? "this workbench does not apply to that asset"}`;
  }

  return `The ${name} side could not be read for the shared window: ${outcome.detail ?? "the read failed"}`;
}

function typeRow(
  left: Placed | undefined,
  right: Placed | undefined,
  outcomes: Record<ComparisonSide, GroupOutcome | undefined>,
  outsideWindow: Record<ComparisonSide, boolean>,
): Pick<EvidenceRow, "difference" | "delta" | "reason"> {
  // 1. Window membership comes first, for whichever sides are present.
  const outside = COMPARISON_SIDES.flatMap((side) => {
    const placed = side === "left" ? left : right;

    return placed?.outsideReason ? [`The ${SIDE_NAME[side]} value is outside the shared window: ${placed.outsideReason}.`] : [];
  });

  if (outside.length > 0) return { difference: "not_comparable", delta: null, reason: outside.join(" ") };

  // 2. A read that did not cover the whole window is not a like-for-like value.
  const gaps = COMPARISON_SIDES.flatMap((side) => {
    const placed = side === "left" ? left : right;

    return placed?.cell.coverageGap ? [`The ${SIDE_NAME[side]} read is incomplete for the shared window: ${placed.cell.coverageGap}`] : [];
  });

  if (gaps.length > 0) return { difference: "not_comparable", delta: null, reason: gaps.join(" ") };

  // 3. Both present and inside the window: this is the only place a difference is computed.
  if (left && right) {
    const result = diffValues(left.cell.value, right.cell.value);

    if (!result.comparable) return { difference: "not_comparable", delta: null, reason: result.reason };

    return { difference: result.difference, delta: result.delta, reason: null };
  }

  // 4. One side only. It is a genuine one-sided item only if the other side
  //    answered for this group; otherwise the absence says nothing.
  const missing: ComparisonSide = left ? "right" : "left";
  const missingOutcome = outcomes[missing];

  if (!missingOutcome || missingOutcome.status !== "ok") {
    return { difference: "not_comparable", delta: null, reason: missingSideReason(missing, missingOutcome) };
  }

  // The other side answered, but not wholly for this window: its silence about
  // this item is the silence of a different window, and proves nothing here.
  if (outsideWindow[missing]) {
    return {
      difference: "not_comparable",
      delta: null,
      reason: `The ${SIDE_NAME[missing]} side's read of this group is not wholly inside the shared window, so the item's absence there cannot be established.`,
    };
  }

  return {
    difference: left ? "only_left" : "only_right",
    delta: null,
    reason: `The ${SIDE_NAME[missing]} side was read for the same window and does not report this item.`,
  };
}

function groupOf(side: SideReport, group: EvidenceGroup): GroupOutcome | undefined {
  return side.groups.find((outcome) => outcome.group === group);
}

export function alignEvidence(
  sides: { left: SideReport; right: SideReport },
  window: ComparisonWindow,
  generatedAt: string,
): EvidenceRow[] {
  const measuredAt = Date.parse(generatedAt);
  const rows: EvidenceRow[] = [];

  for (const group of EVIDENCE_GROUPS) {
    const outcomes = { left: groupOf(sides.left, group), right: groupOf(sides.right, group) };
    const left = indexGroup(outcomes.left, window, measuredAt);
    const right = indexGroup(outcomes.right, window, measuredAt);
    const outsideWindow = {
      left: [...left.values()].some((placed) => !placed.cell.inWindow),
      right: [...right.values()].some((placed) => !placed.cell.inWindow),
    };
    const keys = [...new Set([...left.keys(), ...right.keys()])].sort(
      (a, b) => keyRank(a) - keyRank(b) || compareCodePoints(a, b),
    );

    for (const key of keys) {
      const leftPlaced = left.get(key);
      const rightPlaced = right.get(key);
      const described = (leftPlaced ?? rightPlaced)!.item;

      rows.push({
        key,
        group,
        label: described.label,
        unit: described.unit,
        left: leftPlaced?.cell ?? null,
        right: rightPlaced?.cell ?? null,
        ...typeRow(leftPlaced, rightPlaced, outcomes, outsideWindow),
      });
    }
  }

  return rows;
}
