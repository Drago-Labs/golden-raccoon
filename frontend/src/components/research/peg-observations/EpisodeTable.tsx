"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { pegObservationsMessages } from "@/i18n/research/catalogues/peg-observations";
import type { en } from "@/i18n/research/catalogues/peg-observations/en";
import type { Translator } from "@/i18n/research/core";
import type { DeviationEpisode } from "@/server/research/peg-observations/schema";

function duration(seconds: number | null, t: Translator<typeof en>): string {
  if (seconds === null) return t("notObserved");
  const hours = Math.floor(seconds / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  return hours > 0 ? t("episodes.durationHoursMinutes", { hours, minutes }) : t("episodes.durationMinutes", { minutes });
}

/**
 * Observed threshold episodes.
 *
 * Every duration is between two observed points. Where a gap falls inside an
 * episode the row says the figure is a lower bound, and an episode with no
 * observed recovery says recovery was not seen rather than that it failed.
 */
export function EpisodeTable({ episodes, thresholdBps }: { episodes: DeviationEpisode[]; thresholdBps: number }) {
  const t = useResearchMessages(pegObservationsMessages);

  if (episodes.length === 0) {
    return <WorkbenchEmpty>{t("episodes.empty", { bps: thresholdBps })}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("episodes.caption", { bps: thresholdBps })}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("episodes.started")}</th>
            <th scope="col" className="py-2 pr-3">{t("episodes.recovered")}</th>
            <th scope="col" className="py-2 pr-3">{t("episodes.observedDuration")}</th>
            <th scope="col" className="py-2 pr-3">{t("episodes.peak")}</th>
            <th scope="col" className="py-2 pr-3">{t("episodes.confidence")}</th>
          </tr>
        </thead>
        <tbody>
          {episodes.map((episode) => (
            <tr key={episode.startedAt} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 font-medium">
                {episode.startedAt}
                <span className="mt-1 block text-xs font-normal text-subtle">
                  {t("episodes.directionAndCount", {
                    direction: t(`direction.${episode.direction}`),
                    count: episode.observationCount,
                  })}
                </span>
              </th>
              <td className="py-2 pr-3 text-xs">{episode.recoveredAt ?? <span className="text-subtle">{t("notObserved")}</span>}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {duration(episode.observedDurationSeconds, t)}
                {episode.containsGap ? <span className="block text-subtle">{t("episodes.lowerBound")}</span> : null}
              </td>
              <td className="py-2 pr-3 text-xs tabular-nums">{t("bps", { bps: episode.peakDeviationBps })}</td>
              <td className="py-2 pr-3 text-xs">
                <StatusBadge tone={episode.containsGap || episode.recoveredAt === null ? "warning" : "success"}>
                  {episode.recoveredAt === null
                    ? t("episodes.recoveryUnobserved")
                    : episode.containsGap
                      ? t("episodes.spansGap")
                      : t("episodes.fullyObserved")}
                </StatusBadge>
                <span className="mt-1 block text-subtle">{episode.note}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
