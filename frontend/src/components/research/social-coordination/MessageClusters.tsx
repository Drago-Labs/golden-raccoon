"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { socialCoordinationMessages } from "@/i18n/research/catalogues/social-coordination";
import type { MessageCluster, ObservationRef } from "@/server/research/social-coordination/schema";

/**
 * Repeated-text clusters with their supporting observations.
 *
 * Text is rendered as text — the sanitizer already stripped markup, and React
 * escapes what is left, so a hostile message cannot become markup here.
 */
export function MessageClusters({
  clusters,
  observations,
  expandedClusterId,
  onToggle,
}: {
  clusters: MessageCluster[];
  observations: ObservationRef[];
  expandedClusterId: string | null;
  onToggle: (clusterId: string) => void;
}) {
  const t = useResearchMessages(socialCoordinationMessages);
  const byId = new Map(observations.map((observation) => [observation.observationId, observation]));

  if (clusters.length === 0) {
    return <WorkbenchEmpty>{t("clusters.empty")}</WorkbenchEmpty>;
  }

  return (
    <ul className="space-y-3" data-testid="message-clusters">
      {clusters.map((cluster) => {
        const expanded = cluster.clusterId === expandedClusterId;

        return (
          <li key={cluster.clusterId} className="rounded-xl border border-white/10 p-4">
            <button
              type="button"
              onClick={() => onToggle(cluster.clusterId)}
              aria-expanded={expanded}
              className="w-full text-left focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
            >
              <span className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="warning">{t(`matchKind.${cluster.matchKind}`)}</StatusBadge>
                <span className="text-xs text-subtle">
                  {[
                    t("clusters.messages", { count: cluster.observationIds.length }),
                    t("clusters.distinctAuthors", { count: cluster.distinctAuthorCount }),
                    ...(cluster.spanSeconds !== null ? [t("clusters.span", { seconds: cluster.spanSeconds })] : []),
                  ].join(" · ")}
                </span>
              </span>
              <span className="mt-2 block text-sm">{cluster.sampleText}</span>
            </button>

            <p className="mt-2 text-xs text-subtle">{cluster.note}</p>

            {expanded ? (
              <ul className="mt-3 space-y-1 text-xs">
                {cluster.observationIds.map((observationId) => {
                  const observation = byId.get(observationId);

                  return (
                    <li key={observationId} className="rounded border border-white/10 px-2 py-1">
                      <span className="font-mono text-[11px] text-subtle">{observation?.authorKey ?? t("clusters.unknownAuthor")}</span>
                      <span className="ml-2 text-subtle">{observation?.postedAt ?? t("clusters.noTimestamp")}</span>
                      <span className="mt-1 block">{observation?.text}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
