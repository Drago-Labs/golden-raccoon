"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { evidenceCoverageMessages } from "@/i18n/research/catalogues/evidence-coverage";
import type { Contradiction, SourceObservation } from "@/server/research/evidence-coverage/schema";


/**
 * Contradictions and, just as importantly, the comparisons that were rejected.
 *
 * Showing the rejected pairs is what lets a reader see that the feature looked
 * and declined, rather than wondering whether it looked at all.
 */
export function ConflictInspector({
  contradictions,
  incomparablePairs,
  observations,
}: {
  contradictions: Contradiction[];
  incomparablePairs: Contradiction[];
  observations: SourceObservation[];
}) {
  const t = useResearchMessages(evidenceCoverageMessages);
  const byId = new Map(observations.map((observation) => [observation.observationId, observation]));

  function describe(observationId: string): string {
    const observation = byId.get(observationId);
    if (!observation) return observationId;

    const value =
      observation.value === null
        ? t("conflicts.noValue")
        : observation.value.kind === "number"
          ? `${observation.value.amount} ${observation.value.unit}`
          : t("conflicts.freeText");

    return `${observation.sourceLabel} (${observation.familyLabel}) — ${value}`;
  }

  return (
    <section aria-labelledby="evidence-conflicts-heading" className="space-y-4">
      <h3 id="evidence-conflicts-heading" className="text-sm font-semibold">
        {t("conflicts.heading")}
      </h3>

      {contradictions.length === 0 ? (
        <WorkbenchEmpty compact>{t("conflicts.empty")}</WorkbenchEmpty>
      ) : (
        <ul className="space-y-2" data-testid="contradictions">
          {contradictions.map((conflict) => (
            <li
              key={`${conflict.leftObservationId}-${conflict.rightObservationId}`}
              className="rounded-lg border border-red-300/35 bg-red-400/8 px-3 py-2 text-xs"
            >
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="danger">{t("conflicts.contradiction")}</StatusBadge>
                <span className="font-medium">{conflict.difference}</span>
              </span>
              <span className="mt-1 block text-subtle">{describe(conflict.leftObservationId)}</span>
              <span className="block text-subtle">{describe(conflict.rightObservationId)}</span>
              <span className="mt-1 block text-subtle">{conflict.detail}</span>
            </li>
          ))}
        </ul>
      )}

      {incomparablePairs.length > 0 ? (
        <div data-testid="incomparable-pairs">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-subtle">
            {t("conflicts.declined", { count: incomparablePairs.length })}
          </h4>
          <p className="mt-1 text-xs text-subtle">{t("conflicts.declinedNote")}</p>
          <ul className="mt-2 space-y-2">
            {incomparablePairs.map((pair) => (
              <li
                key={`${pair.leftObservationId}-${pair.rightObservationId}`}
                className="rounded-lg border border-white/10 px-3 py-2 text-xs"
              >
                <StatusBadge tone="warning">{t(`reason.${pair.reason}`)}</StatusBadge>
                <span className="mt-1 block text-subtle">{describe(pair.leftObservationId)}</span>
                <span className="block text-subtle">{describe(pair.rightObservationId)}</span>
                <span className="mt-1 block text-subtle">{pair.detail}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
