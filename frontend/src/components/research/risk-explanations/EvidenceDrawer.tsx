"use client";

import { useEffect, useRef } from "react";
import { StatusBadge } from "@/components/a11y/StatusBadge";
import { useResearchMessages } from "@/i18n/research/client";
import { riskExplanationsMessages } from "@/i18n/research/catalogues/risk-explanations";
import { directionLabel } from "./ContributionTable";
import type { ExplanationContribution, EvidenceSourceSummary } from "@/server/research/risk-explanations/schema";

const statusTone = { connected: "success", mock: "warning", unavailable: "danger" } as const;

/**
 * Side panel showing the source behind one selected contribution.
 *
 * The drawer is a non-modal complementary region: it takes focus when opened so
 * a keyboard user lands on the detail they asked for, and Escape returns them
 * to the table.
 */
export function EvidenceDrawer({
  contribution,
  source,
  onClose,
}: {
  contribution: ExplanationContribution | null;
  source: EvidenceSourceSummary | null;
  onClose: () => void;
}) {
  const t = useResearchMessages(riskExplanationsMessages);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (contribution) headingRef.current?.focus();
  }, [contribution]);

  if (!contribution) {
    return (
      <aside aria-label={t("drawer.label")} className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-subtle">
        {t("drawer.empty")}
      </aside>
    );
  }

  return (
    <aside
      aria-label={t("drawer.label")}
      className="rounded-xl border border-white/10 p-4"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 ref={headingRef} tabIndex={-1} className="text-sm font-semibold outline-none">
          {contribution.label}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-white/15 px-2 py-1 text-xs text-subtle hover:text-[var(--color-fg)] focus-visible:outline-2 focus-visible:outline-[var(--color-brand)]"
        >
          {t("drawer.close")}
        </button>
      </div>

      <dl className="mt-3 space-y-2 text-xs">
        <div>
          <dt className="text-subtle">{t("drawer.reportedBy")}</dt>
          <dd>
            {contribution.agentDisplayName} <span className="font-mono text-[11px] text-subtle">({contribution.agent})</span>
          </dd>
        </div>
        <div>
          <dt className="text-subtle">{t("drawer.contributionKey")}</dt>
          <dd className="break-all font-mono text-[11px]">{contribution.key}</dd>
        </div>
        <div>
          <dt className="text-subtle">{t("drawer.recordedImpact")}</dt>
          <dd>
            {contribution.impact === null
              ? t("drawer.notRecorded")
              : t("drawer.impactWithDirection", {
                  impact: contribution.impact,
                  direction: directionLabel(t, contribution.direction),
                })}
          </dd>
        </div>
        <div>
          <dt className="text-subtle">{t("drawer.detail")}</dt>
          <dd>{contribution.detail}</dd>
        </div>
      </dl>

      <div className="mt-4 border-t border-white/10 pt-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-subtle">{t("drawer.source")}</h4>
        {contribution.evidence.state === "unlinked" ? (
          <p className="mt-2 text-xs text-subtle">{contribution.evidence.note}</p>
        ) : null}
        {contribution.evidence.state === "label_only" ? (
          <p className="mt-2 text-xs text-subtle">
            <span className="font-medium">{contribution.evidence.claimedLabel}</span> — {contribution.evidence.note}
          </p>
        ) : null}
        {source ? (
          <dl className="mt-2 space-y-2 text-xs">
            <div>
              <dt className="text-subtle">{t("drawer.sourceLabel")}</dt>
              <dd className="flex flex-wrap items-center gap-2">
                {source.label}
                <StatusBadge tone={statusTone[source.status]}>{t(`sourceStatus.${source.status}`)}</StatusBadge>
              </dd>
            </div>
            {source.provider ? (
              <div>
                <dt className="text-subtle">{t("drawer.provider")}</dt>
                <dd>{source.provider}</dd>
              </div>
            ) : null}
            {source.checkedAt ? (
              <div>
                <dt className="text-subtle">{t("drawer.checkedAt")}</dt>
                <dd>{source.checkedAt}</dd>
              </div>
            ) : null}
            {source.detail ? (
              <div>
                <dt className="text-subtle">{t("drawer.detail")}</dt>
                <dd>{source.detail}</dd>
              </div>
            ) : null}
            {source.url ? (
              <div>
                <dt className="text-subtle">{t("drawer.reference")}</dt>
                <dd className="break-all font-mono text-[11px]">{source.url}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-subtle">{t("drawer.alsoCitedBy")}</dt>
              <dd>
                {source.contributionKeys.length === 0
                  ? t("drawer.notCited")
                  : t("drawer.citedByCount", { count: source.contributionKeys.length })}
              </dd>
            </div>
          </dl>
        ) : null}
        {contribution.evidence.state === "ambiguous" ? (
          <p className="mt-2 text-xs text-[#f2c86d]">{contribution.evidence.note}</p>
        ) : null}
      </div>
    </aside>
  );
}
