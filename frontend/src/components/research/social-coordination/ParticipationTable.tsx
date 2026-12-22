"use client";

import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { socialCoordinationMessages } from "@/i18n/research/catalogues/social-coordination";
import type { ParticipationRow } from "@/server/research/social-coordination/schema";

/**
 * Messages per author account.
 *
 * Author keys are the opaque values the caller supplied and are shown as such.
 * Nothing here resolves one to a person, and the table carries no judgement
 * about any account.
 */
export function ParticipationTable({ participation }: { participation: ParticipationRow[] }) {
  const t = useResearchMessages(socialCoordinationMessages);

  if (participation.length === 0) {
    return <WorkbenchEmpty>{t("participation.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("participation.caption")}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("participation.authorKey")}</th>
            <th scope="col" className="py-2 pr-3">{t("participation.messages")}</th>
            <th scope="col" className="py-2 pr-3">{t("participation.share")}</th>
            <th scope="col" className="py-2 pr-3">{t("participation.repeatClusters")}</th>
            <th scope="col" className="py-2 pr-3">{t("participation.activeBetween")}</th>
          </tr>
        </thead>
        <tbody>
          {participation.map((row) => (
            <tr key={row.authorKey} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 break-all font-mono text-xs font-medium">{row.authorKey}</th>
              <td className="py-2 pr-3 text-xs tabular-nums">{row.observationCount}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">{Math.round(row.share * 1000) / 10}%</td>
              <td className="py-2 pr-3 text-xs tabular-nums">{row.distinctClusterCount}</td>
              <td className="py-2 pr-3 text-xs">
                {row.firstPostedAt ? (
                  <>
                    <span className="block font-mono text-[11px]">{row.firstPostedAt}</span>
                    <span className="block font-mono text-[11px] text-subtle">{row.lastPostedAt}</span>
                  </>
                ) : (
                  <span className="text-subtle">{t("participation.noTimestamps")}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
