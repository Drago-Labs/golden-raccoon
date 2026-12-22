"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { useResearchMessages } from "@/i18n/research/client";
import { liquidityDepthMessages } from "@/i18n/research/catalogues/liquidity-depth";
import type { LiquidityCoverage, VenueAnalysis } from "@/server/research/liquidity-depth/schema";

/**
 * The standing caveats.
 *
 * Assumptions and qualifications are rendered as lists rather than a single
 * sentence, because a reader deciding whether to trust a depth figure needs to
 * see each condition separately.
 */
export function CoverageNotice({ coverage, venue }: { coverage: LiquidityCoverage; venue: VenueAnalysis | null }) {
  const t = useResearchMessages(liquidityDepthMessages);

  return (
    <section aria-labelledby="liquidity-coverage-heading" className="space-y-4">
      <h3 id="liquidity-coverage-heading" className="text-sm font-semibold">
        {t("coverage.heading")}
      </h3>

      <p className="rounded-xl border border-white/10 px-4 py-3 text-xs text-subtle" data-testid="informational-notice">
        {t("coverage.informational")}
      </p>

      <div className="rounded-xl border border-white/10 p-4">
        <StatusBadge tone={coverage.state === "complete" ? "success" : coverage.state === "empty" ? "neutral" : "warning"}>
          {t(`coverageState.${coverage.state}`)}
        </StatusBadge>
        <p className="mt-2 text-xs text-subtle">{coverage.note}</p>
        <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-subtle">{t("coverage.venues")}</dt>
            <dd className="tabular-nums">
              {t("coverage.modelledOf", { modelled: coverage.modelledVenueCount, total: coverage.venueCount })}
            </dd>
          </div>
          <div>
            <dt className="text-subtle">{t("coverage.staleTruncatedUnsupported")}</dt>
            <dd className="tabular-nums">
              {coverage.staleVenueCount} / {coverage.truncatedVenueCount} / {coverage.unsupportedVenueCount}
            </dd>
          </div>
        </dl>
      </div>

      {venue ? (
        <>
          {venue.qualifications.length > 0 ? (
            <div data-testid="venue-qualifications">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-subtle">
                {t("coverage.qualifications")}
              </h4>
              <ul className="mt-2 space-y-1 text-xs text-[#f2c86d]">
                {venue.qualifications.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {venue.assumptions.length > 0 ? (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-subtle">{t("coverage.assumptions")}</h4>
              <ul className="mt-2 space-y-1 text-xs text-subtle">
                {venue.assumptions.map((assumption) => (
                  <li key={assumption}>{assumption}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
