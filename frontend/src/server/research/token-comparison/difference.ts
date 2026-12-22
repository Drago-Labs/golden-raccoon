/**
 * The difference between two values of one evidence item.
 *
 * This module only ever sees two values that are both inside the window, so it
 * answers `equal` or `different` and nothing else. Whether a pair may be
 * diffed at all is decided in `alignment.ts`.
 *
 * Numbers use the tolerance the snapshot comparison already publishes, so the
 * two comparison features never disagree about whether a score moved. Amounts
 * are integers in base units and are subtracted exactly.
 */
import { COMPARISON_LIMITS } from "@/server/research/report-comparison/schema";
import type { EvidenceDelta, EvidenceValue } from "./schema";

export type ValueDifference =
  | { comparable: true; difference: "equal" | "different"; delta: EvidenceDelta | null }
  | { comparable: false; reason: string };

function trimNumber(value: number): string {
  return String(Number(value.toFixed(6)));
}

function relativePercent(left: number, right: number): number | null {
  if (left === 0) return null;

  return Number((((right - left) / Math.abs(left)) * 100).toFixed(4));
}

function numberDifference(left: number, right: number): ValueDifference {
  const change = right - left;

  if (Math.abs(change) <= COMPARISON_LIMITS.scoreEpsilon) {
    return { comparable: true, difference: "equal", delta: null };
  }

  return {
    comparable: true,
    difference: "different",
    delta: { absolute: trimNumber(change), relativePercent: relativePercent(left, right), higher: change > 0 ? "right" : "left" },
  };
}

// `BigInt()` rather than literals: the project's TypeScript target predates BigInt literals.
const ZERO = BigInt(0);
const PERCENT_SCALE = BigInt(1_000_000);

function amountDifference(left: string, right: string): ValueDifference {
  const leftUnits = BigInt(left);
  const rightUnits = BigInt(right);
  const change = rightUnits - leftUnits;

  if (change === ZERO) return { comparable: true, difference: "equal", delta: null };

  const magnitude = leftUnits < ZERO ? -leftUnits : leftUnits;
  // Ten-thousandths of a percent, computed in integers before the one division
  // that turns the ratio into a display number.
  const percent = magnitude === ZERO ? null : Number((change * PERCENT_SCALE) / magnitude) / 10_000;

  return {
    comparable: true,
    difference: "different",
    delta: { absolute: change.toString(), relativePercent: percent, higher: change > ZERO ? "right" : "left" },
  };
}

export function diffValues(left: EvidenceValue, right: EvidenceValue): ValueDifference {
  if (left.type === "number" && right.type === "number") return numberDifference(left.value, right.value);
  if (left.type === "amount" && right.type === "amount") return amountDifference(left.value, right.value);

  if (left.type === "text" && right.type === "text") {
    return { comparable: true, difference: left.value === right.value ? "equal" : "different", delta: null };
  }

  if (left.type === "flag" && right.type === "flag") {
    return { comparable: true, difference: left.value === right.value ? "equal" : "different", delta: null };
  }

  return {
    comparable: false,
    reason: `The two sides report this item in different forms (${left.type} and ${right.type}), so no difference is computed.`,
  };
}
