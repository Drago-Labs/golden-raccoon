"use client";

import { StatusBadge } from "@/components/a11y/StatusBadge";
import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { exposureMapMessages } from "@/i18n/research/catalogues/exposure-map";
import { fromMicroUsd, type ExposureEdge } from "@/server/research/exposure-map/schema";

/**
 * The keyboard-navigable equivalent of the graph.
 *
 * Every relationship the diagram draws is a row here, including the dropped
 * ones, so nothing is reachable only by looking at the picture.
 */
export function DependencyTable({
  edges,
  labelFor,
}: {
  edges: ExposureEdge[];
  labelFor: (nodeId: string) => { label: string; totalMicroUsd: number } | null;
}) {
  const t = useResearchMessages(exposureMapMessages);

  if (edges.length === 0) {
    return <WorkbenchEmpty>{t("dependencies.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
        <caption className="sr-only">
          {t("dependencies.caption")}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("dependencies.from")}</th>
            <th scope="col" className="py-2 pr-3">{t("dependencies.dependsOn")}</th>
            <th scope="col" className="py-2 pr-3">{t("dependencies.kind")}</th>
            <th scope="col" className="py-2 pr-3">{t("dependencies.provenance")}</th>
            <th scope="col" className="py-2 pr-3">{t("dependencies.attribution")}</th>
          </tr>
        </thead>
        <tbody>
          {edges.map((edge) => {
            const from = labelFor(edge.from);
            const to = labelFor(edge.to);

            return (
              <tr key={`${edge.from}-${edge.to}-${edge.kind}-${edge.status}`} className="border-b border-white/5 align-top">
                <th scope="row" className="py-2 pr-3 font-medium">
                  {from?.label ?? edge.from}
                  <span className="mt-1 block break-all font-mono text-[11px] font-normal text-subtle">{edge.from}</span>
                </th>
                <td className="py-2 pr-3 text-xs">
                  {to?.label ?? edge.to}
                  {to ? (
                    <span className="block text-subtle tabular-nums">
                      ${fromMicroUsd(to.totalMicroUsd).toLocaleString("en-US", { maximumFractionDigits: 2 })}
                    </span>
                  ) : null}
                </td>
                <td className="py-2 pr-3 text-xs">{t(`kind.${edge.kind}`)}</td>
                <td className="py-2 pr-3 text-xs">
                  {t(`provenance.${edge.provenance}`)}
                  {edge.observedAt ? <span className="block text-subtle">{edge.observedAt}</span> : null}
                </td>
                <td className="py-2 pr-3 text-xs">
                  <StatusBadge tone={edge.status === "applied" ? "success" : "warning"}>
                    {t(`edgeStatus.${edge.status}`)}
                  </StatusBadge>
                  <span className="mt-1 block text-subtle">{edge.note}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
