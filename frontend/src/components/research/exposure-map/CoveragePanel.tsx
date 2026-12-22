"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { useResearchMessages } from "@/i18n/research/client";
import { exposureMapMessages } from "@/i18n/research/catalogues/exposure-map";
import type { Translator } from "@/i18n/research/core";
import type { en } from "@/i18n/research/catalogues/exposure-map/en";
import { fromMicroUsd, type ExposureCoverage, type UnresolvedHolding } from "@/server/research/exposure-map/schema";

function usd(microUsd: number | null, t: Translator<typeof en>): string {
  return microUsd === null ? t("coverage.notPriced") : `$${fromMicroUsd(microUsd).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/**
 * What the map could not account for.
 *
 * This panel exists so an incomplete total is never read as a complete one:
 * unpriced holdings, unmapped holdings and dropped edges are each counted and
 * named.
 */
export function CoveragePanel({
  coverage,
  unresolved,
  unmatchedDeclarations,
}: {
  coverage: ExposureCoverage;
  unresolved: UnresolvedHolding[];
  unmatchedDeclarations: Array<{ fromAssetKey: string; reason: string }>;
}) {
  const t = useResearchMessages(exposureMapMessages);

  return (
    <section aria-labelledby="exposure-coverage-heading" className="space-y-4">
      <h3 id="exposure-coverage-heading" className="text-sm font-semibold">
        {t("coverage.heading")}
      </h3>

      <div className="rounded-xl border border-white/10 p-4">
        <StatusBadge tone={coverage.state === "complete" ? "success" : coverage.state === "empty" ? "neutral" : "warning"}>
          {t(`coverageState.${coverage.state}`)}
        </StatusBadge>
        <p className="mt-2 text-xs text-subtle">{coverage.note}</p>
        <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-subtle">{t("coverage.knownValueBase")}</dt>
            <dd className="tabular-nums">{usd(coverage.knownValueMicroUsd, t)}</dd>
          </div>
          <div>
            <dt className="text-subtle">{t("coverage.holdings")}</dt>
            <dd className="tabular-nums">
              {t("coverage.pricedUnpriced", { priced: coverage.pricedHoldingCount, unpriced: coverage.unpricedHoldingCount })}
            </dd>
          </div>
          <div>
            <dt className="text-subtle">{t("coverage.unmappedValue")}</dt>
            <dd className="tabular-nums">
              {t("coverage.unmappedAcross", {
                value: usd(coverage.unmappedValueMicroUsd, t),
                count: coverage.unmappedHoldingCount,
              })}
            </dd>
          </div>
          <div>
            <dt className="text-subtle">{t("coverage.edgesExcluded")}</dt>
            <dd className="tabular-nums">
              {t("coverage.droppedFromCycles", { dropped: coverage.droppedEdgeCount, cycles: coverage.cycleCount })}
            </dd>
          </div>
          <div>
            <dt className="text-subtle">{t("coverage.overlappingGroups")}</dt>
            <dd className="tabular-nums">{coverage.overlappingGroupCount}</dd>
          </div>
        </dl>
      </div>

      {unresolved.length > 0 ? (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-subtle">
            {t("coverage.unresolved", { count: unresolved.length })}
          </h4>
          <ul className="mt-2 space-y-2" data-testid="unresolved-holdings">
            {unresolved.map((entry) => (
              <li key={entry.holdingId} className="rounded-lg border border-white/10 px-3 py-2 text-xs">
                <span className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="warning">{t(`unresolvedReason.${entry.reason}`)}</StatusBadge>
                  <span className="font-medium">{entry.symbol}</span>
                  <span className="tabular-nums text-subtle">{usd(entry.valueMicroUsd, t)}</span>
                </span>
                <span className="mt-1 block text-subtle">{entry.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {unmatchedDeclarations.length > 0 ? (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-subtle">
            {t("coverage.unmatchedDeclarations", { count: unmatchedDeclarations.length })}
          </h4>
          <ul className="mt-2 space-y-2" data-testid="unmatched-declarations">
            {unmatchedDeclarations.map((entry, index) => (
              <li key={`${entry.fromAssetKey}-${index}`} className="rounded-lg border border-white/10 px-3 py-2 text-xs">
                <span className="font-mono">{entry.fromAssetKey}</span>
                <span className="mt-1 block text-subtle">{entry.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
