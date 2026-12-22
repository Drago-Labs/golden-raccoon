"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { newsLineageMessages } from "@/i18n/research/catalogues/news-lineage";
import type { ArticleRef, ClaimTimelineEntry } from "@/server/research/news-lineage/schema";

const kindTone = { event: "success", publication: "neutral", unknown: "warning" } as const;

/**
 * Chronology of the claim.
 *
 * Event time and publication time are labelled distinctly, and an entry that
 * cannot be placed keeps its position at the end with the reason attached
 * rather than being given a time it does not have.
 */
export function ClaimTimeline({ timeline, articles }: { timeline: ClaimTimelineEntry[]; articles: ArticleRef[] }) {
  const t = useResearchMessages(newsLineageMessages);
  const byId = new Map(articles.map((article) => [article.articleId, article]));

  if (timeline.length === 0) {
    return <WorkbenchEmpty>{t("timeline.empty")}</WorkbenchEmpty>;
  }

  return (
    <ol className="space-y-2" data-testid="claim-timeline">
      {timeline.map((entry) => {
        const article = byId.get(entry.articleId);

        return (
          <li key={entry.articleId} className="rounded-lg border border-white/10 px-3 py-2 text-xs">
            <span className="flex flex-wrap items-center gap-2">
              <StatusBadge tone={kindTone[entry.kind]}>{t(`timelineKind.${entry.kind}`)}</StatusBadge>
              <span className="font-mono">{entry.at ?? t("timeline.noTimestamp")}</span>
              {entry.isCorrection ? <StatusBadge tone="warning">{t("timeline.correction")}</StatusBadge> : null}
            </span>
            <span className="mt-1 block">{article?.title}</span>
            <span className="block text-subtle">{article?.domain}</span>
            {entry.uncertainty ? <span className="mt-1 block text-[#f2c86d]">{entry.uncertainty}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
