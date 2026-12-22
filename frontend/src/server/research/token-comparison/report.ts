/**
 * Builds the comparison report from its source: the window, the two sides and
 * the instant both had finished.
 *
 * Everything a reader sees that is *derived* — the aligned rows, the typed
 * differences, the per-side data age, the window statement — is computed here
 * and only here. The service calls this after reading both sides, and a saved
 * comparison is passed through it again before it is stored, so a permalink can
 * never show a difference that does not follow from its own stored evidence
 * and its own stored window.
 */
import { alignEvidence } from "./alignment";
import {
  TOKEN_COMPARISON_SCHEMA_VERSION,
  type ComparisonCoverage,
  type ComparisonSource,
  type ComparisonWindow,
  type EvidenceRow,
  type SideDataAge,
  type SideReport,
  type TokenComparisonReport,
} from "./schema";
import { describeWindow, isInsideWindow } from "./window";

function iso(milliseconds: number): string {
  return new Date(milliseconds).toISOString();
}

/** Age of one side's evidence, measured when the comparison finished. */
export function measureDataAge(side: SideReport, window: ComparisonWindow, generatedAt: string): SideDataAge {
  const measuredAt = Date.parse(generatedAt);
  const items = side.groups.flatMap((group) => group.items);
  const stamps = items.flatMap((item) => {
    const observed = item.observedAt ? Date.parse(item.observedAt) : Number.NaN;

    return Number.isFinite(observed) ? [observed] : [];
  });
  const oldest = stamps.length > 0 ? Math.min(...stamps) : null;
  const newest = stamps.length > 0 ? Math.max(...stamps) : null;

  return {
    stampedItems: stamps.length,
    unstampedItems: items.length - stamps.length,
    oldestObservedAt: oldest === null ? null : iso(oldest),
    newestObservedAt: newest === null ? null : iso(newest),
    oldestAgeSeconds: oldest === null ? null : Math.round((measuredAt - oldest) / 1_000),
    newestAgeSeconds: newest === null ? null : Math.round((measuredAt - newest) / 1_000),
    outsideWindow: items.filter((item) => !isInsideWindow(item, window).inside).length,
  };
}

export function summarizeCoverage(rows: EvidenceRow[]): ComparisonCoverage {
  const count = (kind: EvidenceRow["difference"]) => rows.filter((row) => row.difference === kind).length;
  const notComparable = count("not_comparable");
  const base = {
    rows: rows.length,
    equal: count("equal"),
    different: count("different"),
    onlyLeft: count("only_left"),
    onlyRight: count("only_right"),
    notComparable,
  };

  if (rows.length === 0) {
    return {
      ...base,
      state: "empty",
      detail: "Neither side returned evidence for the shared window, so there is nothing to compare.",
    };
  }

  if (notComparable > 0) {
    return {
      ...base,
      state: "partial",
      detail: `${notComparable} of ${rows.length} rows could not be compared inside the shared window and are marked not comparable instead of being diffed.`,
    };
  }

  return {
    ...base,
    state: "complete",
    detail: `All ${rows.length} rows were read inside the shared window on both sides.`,
  };
}

export function buildComparisonReport(source: ComparisonSource): TokenComparisonReport {
  const rows = alignEvidence(source.sides, source.window, source.generatedAt);

  return {
    schemaVersion: TOKEN_COMPARISON_SCHEMA_VERSION,
    generatedAt: source.generatedAt,
    window: source.window,
    windowStatement: describeWindow(source.window),
    selectedWorkbenches: source.selectedWorkbenches,
    sides: source.sides,
    dataAge: {
      left: measureDataAge(source.sides.left, source.window, source.generatedAt),
      right: measureDataAge(source.sides.right, source.window, source.generatedAt),
    },
    rows,
    coverage: summarizeCoverage(rows),
    readOnly: true,
  };
}
