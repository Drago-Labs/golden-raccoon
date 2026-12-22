"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { channelContinuityMessages } from "@/i18n/research/catalogues/channel-continuity";
import type { ContinuityEvent } from "@/server/research/channel-continuity/schema";

/**
 * Accessible continuity timeline.
 *
 * Events are listed chronologically as evidence. Undated rows stay labelled
 * rather than being placed at the present moment.
 */
export function ContinuityTimeline({ events }: { events: ContinuityEvent[] }) {
  const t = useResearchMessages(channelContinuityMessages);

  if (events.length === 0) {
    return <WorkbenchEmpty>{t("timeline.empty")}</WorkbenchEmpty>;
  }

  return (
    <ol className="space-y-3" data-testid="continuity-timeline">
      {events.map((event) => (
        <li key={event.eventId} className="rounded-xl border border-white/10 p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="neutral">{t(`kind.${event.kind}`)}</StatusBadge>
            <time className="font-mono text-xs text-subtle" dateTime={event.observedAt ?? undefined}>
              {event.observedAt ?? t("timeline.undated")}
            </time>
          </div>
          <p className="mt-2">{event.detail}</p>
          <p className="mt-1 text-xs text-subtle">
            <span className="font-medium">{t("limitation.label")}</span> {event.limitation}
          </p>
        </li>
      ))}
    </ol>
  );
}
