"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { reportComparisonMessages } from "@/i18n/research/catalogues/report-comparison";
import type { ChangeStatus, FactorChange } from "@/server/research/report-comparison/schema";


const statusTone: Record<ChangeStatus, "success" | "warning" | "danger" | "neutral"> = {
  added: "danger",
  removed: "warning",
  changed: "warning",
  unchanged: "neutral",
  ambiguous: "warning",
};

/**
 * Narrative differences: top reasons and missing-data markers.
 *
 * A removed reason is toned as a caveat rather than a success, because the
 * snapshot format cannot tell us whether it was resolved or merely dropped.
 */
export function FactorChanges({
  factors,
  leftLabel,
  rightLabel,
  showUnchanged,
}: {
  factors: FactorChange[];
  leftLabel: string;
  rightLabel: string;
  showUnchanged: boolean;
}) {
  const t = useResearchMessages(reportComparisonMessages);
  const visible = showUnchanged ? factors : factors.filter((factor) => factor.status !== "unchanged");

  if (visible.length === 0) {
    return (
      <WorkbenchEmpty>{factors.length === 0 ? t("factors.none") : t("factors.noDifference")}</WorkbenchEmpty>
    );
  }

  return (
    <ul className="space-y-3">
      {visible.map((factor) => (
        <li key={factor.key} className="rounded-xl border border-white/10 p-3 text-sm">
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={statusTone[factor.status]}>{t(`factorStatus.${factor.status}`)}</StatusBadge>
            <span className="text-xs uppercase tracking-wide text-subtle">
              {factor.kind === "top_reason" ? t("factors.topReason") : t("factors.missingData")}
            </span>
          </span>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-subtle">{leftLabel}</dt>
              <dd className="text-sm">{factor.leftText ?? <span className="text-subtle">{t("factors.notPresent")}</span>}</dd>
            </div>
            <div>
              <dt className="text-xs text-subtle">{rightLabel}</dt>
              <dd className="text-sm">{factor.rightText ?? <span className="text-subtle">{t("factors.notPresent")}</span>}</dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-subtle">{factor.note}</p>
          {factor.candidates && factor.candidates.length > 0 ? (
            <details className="mt-2 text-xs">
              <summary className="cursor-pointer text-subtle">{t("factors.candidates")}</summary>
              <ul className="mt-1 list-disc pl-5 text-subtle">
                {factor.candidates.map((candidate, index) => (
                  <li key={`${factor.key}-${index}`}>{candidate}</li>
                ))}
              </ul>
            </details>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
