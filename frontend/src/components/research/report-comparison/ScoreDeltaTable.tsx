"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { useResearchMessages } from "@/i18n/research/client";
import { reportComparisonMessages } from "@/i18n/research/catalogues/report-comparison";
import type { DeltaDirection, ScoreDelta, VerdictDelta } from "@/server/research/report-comparison/schema";


const directionTone: Record<DeltaDirection, "success" | "warning" | "danger" | "neutral"> = {
  increase: "danger",
  decrease: "success",
  unchanged: "neutral",
  unknown_to_known: "warning",
  known_to_unknown: "warning",
  unknown_both: "neutral",
};


/**
 * Side-by-side numeric comparison.
 *
 * Gaining or losing observability gets its own label and tone, so it can never
 * be read as a numeric move in either direction.
 */
export function ScoreDeltaTable({
  scores,
  verdict,
  leftLabel,
  rightLabel,
}: {
  scores: ScoreDelta[];
  verdict: VerdictDelta;
  leftLabel: string;
  rightLabel: string;
}) {
  const t = useResearchMessages(reportComparisonMessages);
  const formatValue = (value: number | null) => (value === null ? t("scores.notObservable") : String(value));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <caption className="sr-only">{t("scores.caption")}</caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("scores.measure")}</th>
            <th scope="col" className="py-2 pr-3">{leftLabel}</th>
            <th scope="col" className="py-2 pr-3">{rightLabel}</th>
            <th scope="col" className="py-2 pr-3">{t("scores.change")}</th>
          </tr>
        </thead>
        <tbody>
          {scores.map((delta) => (
            <tr key={delta.field} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 font-medium">
                {delta.field === "buyRisk" ? t("scores.buyRisk") : t("scores.confidence")}
              </th>
              <td className="py-2 pr-3 tabular-nums">{formatValue(delta.left)}</td>
              <td className="py-2 pr-3 tabular-nums">{formatValue(delta.right)}</td>
              <td className="py-2 pr-3 text-xs">
                <StatusBadge tone={directionTone[delta.direction]}>{t(`direction.${delta.direction}`)}</StatusBadge>
                <span className="mt-1 block text-subtle">{delta.note}</span>
              </td>
            </tr>
          ))}
          <tr className="align-top">
            <th scope="row" className="py-2 pr-3 font-medium">{t("scores.verdict")}</th>
            <td className="py-2 pr-3">{verdict.left ?? t("scores.notObservable")}</td>
            <td className="py-2 pr-3">{verdict.right ?? t("scores.notObservable")}</td>
            <td className="py-2 pr-3 text-xs">
              <StatusBadge tone={verdict.changed ? "warning" : "neutral"}>
                {verdict.changed ? t("scores.changed") : t("scores.unchanged")}
              </StatusBadge>
              <span className="mt-1 block text-subtle">{verdict.note}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
