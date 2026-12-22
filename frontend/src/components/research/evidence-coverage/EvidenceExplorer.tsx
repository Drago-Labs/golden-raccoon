"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { evidenceCoverageMessages } from "@/i18n/research/catalogues/evidence-coverage";
import { ClaimCoverageTable } from "./ClaimCoverageTable";
import { ConflictInspector } from "./ConflictInspector";
import { FreshnessTimeline } from "./FreshnessTimeline";
import { SourceFamilyPanel } from "./SourceFamilyPanel";
import type { EvidenceReport } from "@/server/research/evidence-coverage/schema";

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; report: EvidenceReport }
  | { status: "error"; code: string; message: string };

export type EvidenceInput = {
  reportId: string;
  generatedAt: string;
  staleAfterSeconds?: number;
  families?: unknown[];
  claims: unknown[];
};

/**
 * Evidence coverage and contradiction explorer.
 *
 * The wrapper remounts the session component on any account or network change,
 * so nothing derived from a previous wallet survives; the generation guard
 * inside discards a response that resolves after the switch.
 */
export function EvidenceExplorer(props: {
  input?: EvidenceInput | null;
  account?: string | null;
  network?: string | null;
  endpoint?: string;
}) {
  const sessionKey = `${(props.account ?? "anonymous").toLowerCase()}|${props.network ?? "unknown"}`;

  return (
    <ExplorerSession
      key={sessionKey}
      sessionKey={sessionKey}
      input={props.input ?? null}
      endpoint={props.endpoint ?? "/api/insights/evidence-coverage"}
    />
  );
}

function ExplorerSession({
  sessionKey,
  input,
  endpoint,
}: {
  sessionKey: string;
  input: EvidenceInput | null;
  endpoint: string;
}) {
  const t = useResearchMessages(evidenceCoverageMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const generation = useRef(0);

  useEffect(() => {
    if (!input) return;

    generation.current += 1;
    const requestGeneration = generation.current;

    Promise.resolve()
      .then(() => {
        if (requestGeneration !== generation.current) return null;
        setState({ status: "loading" });

        return fetch(endpoint, {
          method: "POST",
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(input),
        });
      })
      .then(async (response) => {
        if (!response || requestGeneration !== generation.current) return;

        const payload = await response.json();

        if (requestGeneration !== generation.current) return;

        if (!response.ok) {
          setState({
            status: "error",
            code: typeof payload?.error === "string" ? payload.error : "evidence_analysis_failed",
            message: typeof payload?.message === "string" ? payload.message : t("error.title"),
          });
          return;
        }

        setState({ status: "ready", report: payload.report });
        setSelectedClaimId(payload.report?.claims?.[0]?.claimId ?? null);
      })
      .catch(() => {
        if (requestGeneration !== generation.current) return;
        setState({ status: "error", code: "network_error", message: t("error.network") });
      });

    return () => {
      generation.current += 1;
    };
  }, [endpoint, input, sessionKey, t]);

  const report = state.status === "ready" ? state.report : null;

  const selectedObservations = useMemo(() => {
    if (!report) return [];
    const claim = report.claims.find((entry) => entry.claimId === selectedClaimId);
    if (!claim) return report.observations;
    return report.observations.filter((observation) => claim.observationIds.includes(observation.observationId));
  }, [report, selectedClaimId]);

  const selectedConflicts = useMemo(() => {
    if (!report || !selectedClaimId) return { contradictions: [], incomparablePairs: [] };
    return {
      contradictions: report.contradictions.filter((entry) => entry.claimId === selectedClaimId),
      incomparablePairs: report.incomparablePairs.filter((entry) => entry.claimId === selectedClaimId),
    };
  }, [report, selectedClaimId]);

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : report
          ? t("status.ready", {
              corroborated: report.coverage.corroboratedClaimCount,
              total: report.coverage.claimCount,
              state: t(`coverageState.${report.coverage.state}`),
            })
          : "";

  return (
    <div className="space-y-6" data-testid="evidence-explorer">
      <LiveRegion message={statusMessage} />

      {state.status === "idle" ? (
        <WorkbenchEmpty>{t("state.idle")}</WorkbenchEmpty>
      ) : null}

      {state.status === "loading" ? (
        <WorkbenchLoading>{t("state.loading")}</WorkbenchLoading>
      ) : null}

      {state.status === "error" ? (
        <WorkbenchError title={t("error.title")} message={state.message} code={state.code} />
      ) : null}

      {report ? (
        <>
          <section aria-labelledby="evidence-summary-heading" className="rounded-xl border border-white/10 p-4">
            <h2 id="evidence-summary-heading" className="text-sm font-semibold">
              {t("summary.report", { id: report.reportId })}
            </h2>
            <p className="mt-1 text-xs text-subtle">{t("summary.generatedAt", { time: report.generatedAt })}</p>
            <p className="mt-2 text-xs text-subtle">
              {t("summary.coverage", { state: t(`coverageState.${report.coverage.state}`), note: report.coverage.note })}
            </p>
            {report.coverage.redactedFieldCount > 0 ? (
              <p className="mt-2 text-xs text-subtle" data-testid="redaction-summary">
                {t("summary.redacted", { count: report.coverage.redactedFieldCount })}
              </p>
            ) : null}
          </section>

          <section aria-labelledby="evidence-claims-heading">
            <h2 id="evidence-claims-heading" className="text-sm font-semibold">
              {t("claims.heading", { count: report.claims.length })}
            </h2>
            <div className="mt-3">
              <ClaimCoverageTable claims={report.claims} selectedClaimId={selectedClaimId} onSelect={setSelectedClaimId} />
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <ConflictInspector
              contradictions={selectedConflicts.contradictions}
              incomparablePairs={selectedConflicts.incomparablePairs}
              observations={report.observations}
            />

            <div className="space-y-6">
              <SourceFamilyPanel families={report.families} observations={report.observations} />

              <section aria-labelledby="evidence-timeline-heading">
                <h3 id="evidence-timeline-heading" className="text-sm font-semibold">
                  {t("timeline.heading")}
                </h3>
                <div className="mt-3">
                  <FreshnessTimeline timeline={report.timeline} observations={selectedObservations} />
                </div>
              </section>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
