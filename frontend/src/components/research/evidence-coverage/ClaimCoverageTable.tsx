"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { evidenceCoverageMessages } from "@/i18n/research/catalogues/evidence-coverage";
import type { ClaimCoverage } from "@/server/research/evidence-coverage/schema";


const stateTone: Record<ClaimCoverage["state"], "success" | "warning" | "danger" | "neutral"> = {
  corroborated: "success",
  single_family: "warning",
  incomparable: "warning",
  contradicted: "danger",
  uncovered: "danger",
};

/**
 * Coverage per claim.
 *
 * The column that matters is independent families, not observation count: the
 * table shows both side by side so a claim with six observations from one
 * vendor cannot read as six confirmations.
 */
export function ClaimCoverageTable({
  claims,
  selectedClaimId,
  onSelect,
}: {
  claims: ClaimCoverage[];
  selectedClaimId: string | null;
  onSelect: (claimId: string) => void;
}) {
  const t = useResearchMessages(evidenceCoverageMessages);

  if (claims.length === 0) {
    return <WorkbenchEmpty>{t("claims.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("claims.caption")}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("claims.claim")}</th>
            <th scope="col" className="py-2 pr-3">{t("claims.independentFamilies")}</th>
            <th scope="col" className="py-2 pr-3">{t("claims.observations")}</th>
            <th scope="col" className="py-2 pr-3">{t("claims.freshness")}</th>
            <th scope="col" className="py-2 pr-3">{t("claims.coverage")}</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((claim) => (
            <tr
              key={claim.claimId}
              aria-selected={claim.claimId === selectedClaimId}
              className={`border-b border-white/5 align-top ${claim.claimId === selectedClaimId ? "bg-white/5" : ""}`}
            >
              <th scope="row" className="py-2 pr-3 font-medium">
                <button
                  type="button"
                  onClick={() => onSelect(claim.claimId)}
                  className="text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
                >
                  {claim.label}
                </button>
                <span className="mt-1 block break-all font-mono text-[11px] font-normal text-subtle">
                  {claim.subjectIdentityKey}
                </span>
              </th>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {claim.independentFamilyCount}
                {claim.redundantObservationCount > 0 ? (
                  <span className="block text-subtle">
                    {t("claims.redundant", { count: claim.redundantObservationCount })}
                  </span>
                ) : null}
              </td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {claim.observationIds.length}
                <span className="block text-subtle">
                  {t("claims.connectedUnavailable", { connected: claim.connectedCount, unavailable: claim.unavailableCount })}
                </span>
              </td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {t("claims.freshStale", { fresh: claim.freshCount, stale: claim.staleCount })}
                <span className="block text-subtle">{t("claims.unknownAge", { count: claim.unknownFreshnessCount })}</span>
              </td>
              <td className="py-2 pr-3 text-xs">
                <StatusBadge tone={stateTone[claim.state]}>{t(`claimState.${claim.state}`)}</StatusBadge>
                <span className="mt-1 block text-subtle">{claim.note}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
