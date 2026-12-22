"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { channelContinuityMessages } from "@/i18n/research/catalogues/channel-continuity";
import type { CrossLinkEdge } from "@/server/research/channel-continuity/schema";

/**
 * Cross-link graph rendered as an accessible table.
 *
 * URLs are shown as text, never as navigable links, so a hostile target cannot
 * be followed from this inspector.
 */
export function CrossLinkTable({ edges }: { edges: CrossLinkEdge[] }) {
  const t = useResearchMessages(channelContinuityMessages);

  if (edges.length === 0) {
    return <WorkbenchEmpty>{t("crossLinks.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto" data-testid="cross-link-table">
      <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("crossLinks.caption")}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("crossLinks.from")}</th>
            <th scope="col" className="py-2 pr-3">{t("crossLinks.to")}</th>
            <th scope="col" className="py-2 pr-3">{t("crossLinks.hostname")}</th>
            <th scope="col" className="py-2 pr-3">{t("crossLinks.firstSeen")}</th>
            <th scope="col" className="py-2 pr-3">{t("crossLinks.count")}</th>
            <th scope="col" className="py-2 pr-3">{t("crossLinks.safety")}</th>
          </tr>
        </thead>
        <tbody>
          {edges.map((edge) => (
            <tr key={edge.edgeId} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 font-mono text-xs font-medium">
                {edge.fromUrl ?? t("crossLinks.noUrl")}
              </th>
              <td className="py-2 pr-3 font-mono text-xs">{edge.toUrl}</td>
              <td className="py-2 pr-3 text-xs">{edge.toHostname ?? "—"}</td>
              <td className="py-2 pr-3 font-mono text-xs">{edge.firstSeenAt ?? t("timeline.undated")}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">{edge.observationCount}</td>
              <td className="py-2 pr-3 text-xs">
                {edge.blocked ? (
                  <StatusBadge tone="warning">{t("crossLinks.blocked")}</StatusBadge>
                ) : (
                  <span className="text-subtle">{t("crossLinks.recorded")}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
