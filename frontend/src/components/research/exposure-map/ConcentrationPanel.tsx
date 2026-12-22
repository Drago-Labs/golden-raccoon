"use client";

import { WorkbenchEmpty } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { exposureMapMessages } from "@/i18n/research/catalogues/exposure-map";
import { fromMicroUsd, type ExposureGroup } from "@/server/research/exposure-map/schema";

function usd(microUsd: number): string {
  return `$${fromMicroUsd(microUsd).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

/**
 * Grouped exposure, largest first.
 *
 * The share column is explicitly labelled as a share of *known value*, and the
 * caption says that groups overlap, because an asset belongs to both its issuer
 * and its protocol and the column therefore does not sum to 100%.
 */
export function ConcentrationPanel({ groups }: { groups: ExposureGroup[] }) {
  const t = useResearchMessages(exposureMapMessages);

  if (groups.length === 0) {
    return <WorkbenchEmpty>{t("groups.empty")}</WorkbenchEmpty>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[42rem] border-collapse text-left text-sm">
        <caption className="py-2 text-left text-xs text-subtle">
          {t("groups.caption")}
        </caption>
        <thead>
          <tr className="border-b border-white/10 text-xs uppercase tracking-wide text-subtle">
            <th scope="col" className="py-2 pr-3">{t("groups.group")}</th>
            <th scope="col" className="py-2 pr-3">{t("groups.kind")}</th>
            <th scope="col" className="py-2 pr-3">{t("groups.holdings")}</th>
            <th scope="col" className="py-2 pr-3">{t("groups.exposure")}</th>
            <th scope="col" className="py-2 pr-3">{t("groups.shareOfKnownValue")}</th>
            <th scope="col" className="py-2 pr-3">{t("groups.evidence")}</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={group.nodeId} className="border-b border-white/5 align-top">
              <th scope="row" className="py-2 pr-3 font-medium">
                {group.label}
                <span className="mt-1 block text-xs font-normal text-subtle">{group.network ?? t("groups.networkUnknown")}</span>
              </th>
              <td className="py-2 pr-3 text-xs">{t(`kind.${group.kind}`)}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">{group.holdingCount}</td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {usd(group.totalMicroUsd)}
                <span className="block text-subtle">{t("groups.lookThrough", { amount: usd(group.lookThroughMicroUsd) })}</span>
              </td>
              <td className="py-2 pr-3 text-xs tabular-nums">
                {group.sharePercentOfKnownValue === null ? (
                  <span className="text-subtle">{t("notDerivable")}</span>
                ) : (
                  `${group.sharePercentOfKnownValue}%`
                )}
              </td>
              <td className="py-2 pr-3 text-xs">
                {group.provenances.length === 0 ? (
                  <span className="text-subtle">{t("groups.noEvidence")}</span>
                ) : (
                  group.provenances.map((provenance) => t(`provenance.${provenance}`)).join(", ")
                )}
                {group.earliestObservedAt ? (
                  <span className="block text-subtle">
                    {group.latestObservedAt && group.latestObservedAt !== group.earliestObservedAt
                      ? t("groups.observedRange", { earliest: group.earliestObservedAt, latest: group.latestObservedAt })
                      : t("groups.observedAt", { time: group.earliestObservedAt })}
                  </span>
                ) : (
                  <span className="block text-subtle">{t("groups.noObservationTime")}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
