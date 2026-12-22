"use client";

import { useEffect, useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { socialCoordinationMessages } from "@/i18n/research/catalogues/social-coordination";
import { StatusBadge } from "@/components/a11y/StatusBadge";
import { ActivityTimeline } from "./ActivityTimeline";
import { MessageClusters } from "./MessageClusters";
import { ParticipationTable } from "./ParticipationTable";
import { SamplingNotice } from "./SamplingNotice";
import type { CoordinationReport } from "@/server/research/social-coordination/schema";

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; report: CoordinationReport }
  | { status: "error"; code: string; message: string };

export type CoordinationInput = {
  observedAt: string;
  sampleIsExhaustive?: boolean;
  observations: unknown[];
};

/**
 * Coordinated-activity pattern workbench.
 *
 * The wrapper remounts the session component on any account or network change.
 * Uploaded observations live only in this component's state, so the remount is
 * also what clears them: nothing is persisted anywhere.
 */
export function SocialPatternWorkbench(props: {
  input?: CoordinationInput | null;
  account?: string | null;
  network?: string | null;
  endpoint?: string;
}) {
  const sessionKey = `${(props.account ?? "anonymous").toLowerCase()}|${props.network ?? "unknown"}`;

  return (
    <WorkbenchSession
      key={sessionKey}
      sessionKey={sessionKey}
      input={props.input ?? null}
      endpoint={props.endpoint ?? "/api/insights/social-coordination"}
    />
  );
}

function WorkbenchSession({
  sessionKey,
  input,
  endpoint,
}: {
  sessionKey: string;
  input: CoordinationInput | null;
  endpoint: string;
}) {
  const t = useResearchMessages(socialCoordinationMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const [expandedClusterId, setExpandedClusterId] = useState<string | null>(null);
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
            code: typeof payload?.error === "string" ? payload.error : "coordination_analysis_failed",
            message: typeof payload?.message === "string" ? payload.message : t("error.title"),
          });
          return;
        }

        setState({ status: "ready", report: payload.report });
      })
      .catch(() => {
        if (requestGeneration !== generation.current) return;
        setState({ status: "error", code: "network_error", message: t("error.network") });
      });

    return () => {
      // Voids the in-flight request and drops the uploaded observations with it.
      generation.current += 1;
    };
  }, [endpoint, input, sessionKey, t]);

  const report = state.status === "ready" ? state.report : null;

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : report
          ? t("status.ready", {
              count: report.findings.length,
              analysed: report.sampling.analysedCount,
              state: t(`coverageState.${report.coverage.state}`),
            })
          : "";

  return (
    <div className="space-y-6" data-testid="social-pattern-workbench">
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
          <SamplingNotice sampling={report.sampling} coverage={report.coverage} />

          <p className="rounded-xl border border-white/10 px-4 py-3 text-xs text-subtle" data-testid="measurement-notice">
            {t("notice.measurement")}
          </p>

          <section aria-labelledby="coordination-findings-heading">
            <h2 id="coordination-findings-heading" className="text-sm font-semibold">
              {t("findings.heading", { count: report.findings.length })}
            </h2>
            {report.findings.length === 0 ? (
              <WorkbenchEmpty spaced>{t("findings.empty")}</WorkbenchEmpty>
            ) : (
              <ul className="mt-3 space-y-3" data-testid="findings">
                {report.findings.map((finding) => (
                  <li key={finding.findingId} className="rounded-xl border border-white/10 p-4 text-sm">
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={finding.strength === "measured" ? "warning" : "neutral"}>
                        {finding.strength === "measured" ? t("findings.measured") : t("findings.insufficient")}
                      </StatusBadge>
                      <span className="text-xs uppercase tracking-wide text-subtle">
                        {t(`kind.${finding.kind}`)}
                      </span>
                    </span>
                    <p className="mt-2">{finding.measurement}</p>
                    <p className="mt-2 text-xs text-subtle">
                      <span className="font-medium">{t("findings.threshold")}</span> {finding.threshold}
                    </p>
                    <p className="mt-1 text-xs text-subtle">
                      <span className="font-medium">{t("findings.limitation")}</span> {finding.limitation}
                    </p>
                    {finding.supportingObservationIds.length > 0 ? (
                      <p className="mt-1 text-xs text-subtle">
                        {t("findings.supporting", { count: finding.supportingObservationIds.length })}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="coordination-clusters-heading">
            <h2 id="coordination-clusters-heading" className="text-sm font-semibold">
              {t("clusters.heading")}
            </h2>
            <div className="mt-3">
              <MessageClusters
                clusters={report.clusters}
                observations={report.observations}
                expandedClusterId={expandedClusterId}
                onToggle={(clusterId) => setExpandedClusterId(clusterId === expandedClusterId ? null : clusterId)}
              />
            </div>
          </section>

          <section aria-labelledby="coordination-timeline-heading">
            <h2 id="coordination-timeline-heading" className="text-sm font-semibold">
              {t("timeline.heading")}
            </h2>
            <div className="mt-3">
              <ActivityTimeline buckets={report.timeline} bucketSeconds={report.thresholds.burstBucketSeconds} />
            </div>
          </section>

          <section aria-labelledby="coordination-participation-heading">
            <h2 id="coordination-participation-heading" className="text-sm font-semibold">
              {t("participation.heading")}
            </h2>
            <div className="mt-3">
              <ParticipationTable participation={report.participation} />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
