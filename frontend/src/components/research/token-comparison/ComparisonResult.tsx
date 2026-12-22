"use client";

import { useState } from "react";
import type { TokenComparisonReport } from "@/server/research/token-comparison/schema";
import { EvidenceTable } from "./EvidenceTable";
import { SideSummary } from "./SideSummary";
import { WindowStatement } from "./WindowStatement";
import { formatInstant, sideName } from "./format";

/**
 * A finished comparison: the window statement, both sides with their data
 * age, and the aligned evidence table. The live workspace and the saved
 * permalink render the same component, so a stored comparison looks exactly
 * like the one that was saved.
 */
export function ComparisonResult({ comparison }: { comparison: TokenComparisonReport }) {
  const [showEqual, setShowEqual] = useState(true);
  const names = { left: sideName(comparison.sides.left), right: sideName(comparison.sides.right) };
  const windowSummary = `Differences are computed from the same data window for both assets: evidence observed between ${formatInstant(
    comparison.window.opensAt,
  )} and ${formatInstant(comparison.window.closesAt)}${
    comparison.window.ledgerRange
      ? `, and ledgers ${comparison.window.ledgerRange.fromLedger}–${comparison.window.ledgerRange.toLedger} on ${comparison.window.ledgerRange.network}`
      : ""
  }.`;

  return (
    <div className="space-y-6" data-testid="comparison-result">
      <section aria-labelledby="token-comparison-sides-heading">
        <h2 id="token-comparison-sides-heading" className="text-sm font-semibold">
          Assets and data age
        </h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          <SideSummary side={comparison.sides.left} age={comparison.dataAge.left} title="Left" />
          <SideSummary side={comparison.sides.right} age={comparison.dataAge.right} title="Right" />
        </div>
      </section>

      <WindowStatement window={comparison.window} statement={comparison.windowStatement} />

      <section aria-labelledby="token-comparison-evidence-heading">
        <h2 id="token-comparison-evidence-heading" className="text-sm font-semibold">
          Aligned evidence
        </h2>
        <p className="mt-1 text-xs text-subtle" data-testid="coverage-detail">
          {comparison.coverage.different} different, {comparison.coverage.equal} equal,{" "}
          {comparison.coverage.onlyLeft + comparison.coverage.onlyRight} on one side only,{" "}
          {comparison.coverage.notComparable} not comparable. {comparison.coverage.detail}
        </p>
        <label className="mt-3 flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={showEqual}
            onChange={(event) => setShowEqual(event.target.checked)}
            className="h-4 w-4"
          />
          Show equal rows
        </label>
        <div className="mt-3">
          <EvidenceTable rows={comparison.rows} names={names} windowSummary={windowSummary} showEqual={showEqual} />
        </div>
      </section>
    </div>
  );
}
