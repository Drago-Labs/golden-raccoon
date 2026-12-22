"use client";

import type { ContinuityCoverage, SourceCoverageRow } from "@/server/research/channel-continuity/schema";
import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { channelContinuityMessages } from "@/i18n/research/catalogues/channel-continuity";

export function SourceCoveragePanel({
  rows,
  coverage,
}: {
  rows: SourceCoverageRow[];
  coverage: ContinuityCoverage;
}) {
  const t = useResearchMessages(channelContinuityMessages);

  return (
    <div className="space-y-3" data-testid="source-coverage">
      <div className="rounded-xl border border-white/10 px-4 py-3 text-sm">
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge
            tone={coverage.state === "complete" ? "success" : coverage.state === "empty" ? "neutral" : "warning"}
          >
            {t(`coverageState.${coverage.state}`)}
          </StatusBadge>
          <span className="text-xs text-subtle">
            {t("coverage.summary", {
              analysable: coverage.analysableCount,
              total: coverage.observationCount,
              events: coverage.eventCount,
            })}
          </span>
        </span>
        <p className="mt-2 text-xs text-subtle">{coverage.note}</p>
      </div>

      {rows.length === 0 ? (
        <WorkbenchEmpty>{t("coverage.empty")}</WorkbenchEmpty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <caption className="py-2 text-left text-xs text-subtle">
              {t("coverage.caption")}
            </caption>
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
                <th scope="col" className="py-2 pr-3">{t("coverage.source")}</th>
                <th scope="col" className="py-2 pr-3">{t("coverage.observations")}</th>
                <th scope="col" className="py-2 pr-3">{t("coverage.subjects")}</th>
                <th scope="col" className="py-2 pr-3">{t("coverage.failed")}</th>
                <th scope="col" className="py-2 pr-3">{t("coverage.missingArchive")}</th>
                <th scope="col" className="py-2 pr-3">{t("coverage.blocked")}</th>
                <th scope="col" className="py-2 pr-3">{t("coverage.claimKinds")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.sourceLabel} className="border-b border-white/5 align-top">
                  <th scope="row" className="py-2 pr-3 text-xs font-medium">
                    {row.sourceLabel}
                  </th>
                  <td className="py-2 pr-3 text-xs tabular-nums">{row.observationCount}</td>
                  <td className="py-2 pr-3 text-xs tabular-nums">{row.subjectCount}</td>
                  <td className="py-2 pr-3 text-xs tabular-nums">{row.failedCount}</td>
                  <td className="py-2 pr-3 text-xs tabular-nums">{row.missingArchiveCount}</td>
                  <td className="py-2 pr-3 text-xs tabular-nums">{row.blockedUnsafeCount}</td>
                  <td className="py-2 pr-3 text-xs tabular-nums">
                    {row.canonicalReferenceCount} / {row.userSuppliedCount} / {row.ambiguousCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
