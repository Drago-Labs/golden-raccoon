"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { newsLineageMessages } from "@/i18n/research/catalogues/news-lineage";
import type { ArticleRef, CorroborationSummary, StoryCluster } from "@/server/research/news-lineage/schema";


const stateTone = {
  corroborated: "success",
  single_outlet: "warning",
  syndication_only: "warning",
  indeterminate: "neutral",
} as const;


/**
 * Story lineages, with the reason each one was formed.
 *
 * The independent-outlet count sits next to the member count deliberately: a
 * lineage with four articles and one independent outlet must not read as four
 * confirmations.
 */
export function StoryClusters({
  clusters,
  corroboration,
  articles,
  selectedClusterId,
  onSelect,
}: {
  clusters: StoryCluster[];
  corroboration: CorroborationSummary[];
  articles: ArticleRef[];
  selectedClusterId: string | null;
  onSelect: (clusterId: string) => void;
}) {
  const t = useResearchMessages(newsLineageMessages);
  const byId = new Map(articles.map((article) => [article.articleId, article]));
  const summaryById = new Map(corroboration.map((entry) => [entry.clusterId, entry]));

  if (clusters.length === 0) {
    return <WorkbenchEmpty>{t("clusters.empty")}</WorkbenchEmpty>;
  }

  return (
    <ul className="space-y-3" data-testid="story-clusters">
      {clusters.map((cluster) => {
        const summary = summaryById.get(cluster.clusterId);
        const selected = cluster.clusterId === selectedClusterId;

        return (
          <li
            key={cluster.clusterId}
            className={`rounded-xl border p-4 ${selected ? "border-[var(--color-brand)]" : "border-white/10"}`}
          >
            <button
              type="button"
              onClick={() => onSelect(cluster.clusterId)}
              aria-expanded={selected}
              className="w-full text-left focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
            >
              <span className="flex flex-wrap items-center gap-2">
                {summary ? <StatusBadge tone={stateTone[summary.state]}>{t(`clusterState.${summary.state}`)}</StatusBadge> : null}
                <span className="text-sm font-medium">{cluster.headline}</span>
              </span>
              <span className="mt-1 block text-xs text-subtle">
                {[
                  t("count.articles", { count: cluster.members.length }),
                  t("count.independentOutlets", { count: cluster.independentOutletCount }),
                  t("count.copies", { count: cluster.syndicatedCopyCount }),
                  t("count.unknown", { count: cluster.unknownProvenanceCount }),
                ].join(" · ")}
              </span>
            </button>

            <p className="mt-2 text-xs text-subtle">{summary?.note ?? cluster.note}</p>

            {selected ? (
              <ul className="mt-3 space-y-2">
                {cluster.members.map((member) => {
                  const article = byId.get(member.articleId);

                  return (
                    <li key={member.articleId} className="rounded-lg border border-white/10 px-3 py-2 text-xs">
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={article?.role === "independent" ? "success" : "neutral"}>
                          {article ? t(`role.${article.role}`) : t("clusters.unknownRole")}
                        </StatusBadge>
                        <span className="font-medium">{article?.domain ?? t("clusters.unknownOutlet")}</span>
                        <span className="text-subtle">{t(`reason.${member.reason}`)}</span>
                        {member.similarity !== null ? (
                          <span className="text-subtle">{t("clusters.similarity", { value: member.similarity })}</span>
                        ) : null}
                      </span>
                      <span className="mt-1 block">{article?.title}</span>
                      <span className="mt-1 block text-subtle">{member.detail}</span>
                      <span className="mt-1 block text-subtle">{article?.roleReason}</span>
                      {article?.originalId ? (
                        <span className="mt-1 block font-mono text-[11px] text-subtle">
                          {t("clusters.providerId", { id: article.originalId })}
                        </span>
                      ) : null}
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
