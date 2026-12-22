"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { riskExplanationsMessages } from "@/i18n/research/catalogues/risk-explanations";
import type { en } from "@/i18n/research/catalogues/risk-explanations/en";
import type { NamespaceKey, Translator } from "@/i18n/research/core";
import type { ExplanationContribution } from "@/server/research/risk-explanations/schema";

const evidenceTone = {
  resolved: "success",
  ambiguous: "warning",
  label_only: "warning",
  unlinked: "neutral",
} as const;

const directionKey = {
  risk_increase: "direction.risk_increase",
  risk_decrease: "direction.risk_decrease",
  neutral: "direction.neutral",
} satisfies Record<string, NamespaceKey<typeof riskExplanationsMessages>>;

/**
 * The reader-facing name of a factor direction. The report types the field as
 * a plain string, so a value outside the known set is shown as recorded.
 */
export function directionLabel(t: Translator<typeof en>, direction: string): string {
  return Object.hasOwn(directionKey, direction)
    ? t(directionKey[direction as keyof typeof directionKey])
    : direction.replace(/_/g, " ");
}

/**
 * Tabular view of every contribution.
 *
 * Scored and descriptive rows are labelled rather than merged, and a row whose
 * impact is `null` renders an explicit "not recorded" cell so an empty column
 * can never be read as a zero contribution.
 */
export function ContributionTable({
  contributions,
  selectedKey,
  onSelect,
  caption,
}: {
  contributions: ExplanationContribution[];
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  caption: string;
}) {
  const t = useResearchMessages(riskExplanationsMessages);

  if (contributions.length === 0) {
    return <WorkbenchEmpty>{t("table.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("table.factor")}</th>
            <th scope="col" className="py-2 pr-3">{t("table.agent")}</th>
            <th scope="col" className="py-2 pr-3">{t("table.category")}</th>
            <th scope="col" className="py-2 pr-3">{t("table.kind")}</th>
            <th scope="col" className="py-2 pr-3">{t("table.recordedImpact")}</th>
            <th scope="col" className="py-2 pr-3">{t("table.evidence")}</th>
          </tr>
        </thead>
        <tbody>
          {contributions.map((contribution) => (
            <tr
              key={contribution.key}
              data-contribution-key={contribution.key}
              aria-selected={contribution.key === selectedKey}
              className={`border-b border-white/5 align-top ${contribution.key === selectedKey ? "bg-white/5" : ""}`}
            >
              <th scope="row" className="py-2 pr-3 font-medium">
                <button
                  type="button"
                  onClick={() => onSelect?.(contribution.key)}
                  className="text-left underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
                >
                  {contribution.label}
                </button>
                {contribution.critical ? (
                  <span className="ml-2 rounded border border-red-300/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-red-200">
                    {t("table.critical")}
                  </span>
                ) : null}
                <span className="mt-1 block text-xs font-normal text-subtle">{contribution.detail}</span>
              </th>
              <td className="py-2 pr-3 text-xs">
                {contribution.agentDisplayName}
                <span className="block font-mono text-[11px] text-subtle">{contribution.agent}</span>
              </td>
              <td className="py-2 pr-3 text-xs">{contribution.category}</td>
              <td className="py-2 pr-3 text-xs">
                {t(`kind.${contribution.kind}`)}
              </td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {contribution.impact === null ? (
                  <span className="text-subtle">{t("table.notRecorded")}</span>
                ) : (
                  <>
                    {contribution.impact}
                    <span className="block text-[11px] text-subtle">
                      {contribution.weight === null
                        ? t("table.directionNoWeight", { direction: directionLabel(t, contribution.direction) })
                        : t("table.directionWeight", {
                            direction: directionLabel(t, contribution.direction),
                            weight: contribution.weight,
                          })}
                    </span>
                  </>
                )}
              </td>
              <td className="py-2 pr-3 text-xs">
                <StatusBadge tone={evidenceTone[contribution.evidence.state]}>
                  {t(`evidenceState.${contribution.evidence.state}`)}
                </StatusBadge>
                {contribution.evidence.claimedLabel ? (
                  <span className="mt-1 block text-[11px] text-subtle">{contribution.evidence.claimedLabel}</span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
