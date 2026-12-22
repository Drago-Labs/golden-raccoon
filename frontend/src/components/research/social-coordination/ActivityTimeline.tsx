"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { socialCoordinationMessages } from "@/i18n/research/catalogues/social-coordination";
import type { ActivityBucket } from "@/server/research/social-coordination/schema";

/**
 * Observation volume by time window.
 *
 * A table rather than a chart: the multiple-of-median figure is the whole
 * signal, and it reads better as a number than as a bar a reader has to
 * estimate. Undated observations do not appear here at all, which the sampling
 * notice explains.
 */
export function ActivityTimeline({ buckets, bucketSeconds }: { buckets: ActivityBucket[]; bucketSeconds: number }) {
  const t = useResearchMessages(socialCoordinationMessages);

  if (buckets.length === 0) {
    return <WorkbenchEmpty>{t("timeline.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("timeline.caption", { seconds: bucketSeconds })}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("timeline.windowStarts")}</th>
            <th scope="col" className="py-2 pr-3">{t("timeline.observations")}</th>
            <th scope="col" className="py-2 pr-3">{t("timeline.distinctAuthors")}</th>
            <th scope="col" className="py-2 pr-3">{t("timeline.vsMedian")}</th>
            <th scope="col" className="py-2 pr-3">{t("timeline.flagged")}</th>
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket) => (
            <tr key={bucket.startsAt} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 font-mono text-xs font-medium">{bucket.startsAt}</th>
              <td className="py-2 pr-3 text-xs tabular-nums">{bucket.observationCount}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">{bucket.distinctAuthorCount}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {bucket.multipleOfMedian === null ? (
                  <span className="text-subtle">{t("timeline.notDerivable")}</span>
                ) : (
                  t("timeline.multiple", { value: bucket.multipleOfMedian })
                )}
              </td>
              <td className="py-2 pr-3 text-xs">
                {bucket.isBurst ? (
                  <StatusBadge tone="warning">{t("timeline.aboveThreshold")}</StatusBadge>
                ) : (
                  <span className="text-subtle">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
