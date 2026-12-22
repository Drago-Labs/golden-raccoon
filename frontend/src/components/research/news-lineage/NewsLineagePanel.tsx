"use client";

import { useEffect, useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { newsLineageMessages } from "@/i18n/research/catalogues/news-lineage";
import { ArticleEvidence } from "./ArticleEvidence";
import { ClaimTimeline } from "./ClaimTimeline";
import { CorroborationTable } from "./CorroborationTable";
import { StoryClusters } from "./StoryClusters";
import type { LineageReport } from "@/server/research/news-lineage/schema";

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; report: LineageReport }
  | { status: "error"; code: string; message: string };

export type LineageInput = { observedAt: string; articles: unknown[] };

/**
 * Story lineage panel.
 *
 * The wrapper remounts the session component on any account or network change,
 * so nothing derived from a previous wallet survives; the generation guard
 * inside discards a response that resolves after the switch.
 */
export function NewsLineagePanel(props: {
  input?: LineageInput | null;
  account?: string | null;
  network?: string | null;
  endpoint?: string;
}) {
  const sessionKey = `${(props.account ?? "anonymous").toLowerCase()}|${props.network ?? "unknown"}`;

  return (
    <LineageSession
      key={sessionKey}
      sessionKey={sessionKey}
      input={props.input ?? null}
      endpoint={props.endpoint ?? "/api/insights/news-lineage"}
    />
  );
}

function LineageSession({
  sessionKey,
  input,
  endpoint,
}: {
  sessionKey: string;
  input: LineageInput | null;
  endpoint: string;
}) {
  const t = useResearchMessages(newsLineageMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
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
            code: typeof payload?.error === "string" ? payload.error : "lineage_analysis_failed",
            message: typeof payload?.message === "string" ? payload.message : t("error.title"),
          });
          return;
        }

        setState({ status: "ready", report: payload.report });
        setSelectedClusterId(payload.report?.clusters?.[0]?.clusterId ?? null);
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

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : report
          ? t("status.ready", {
              count: report.clusters.length,
              articles: report.articles.length,
              state: t(`coverageState.${report.coverage.state}`),
            })
          : "";

  return (
    <div className="space-y-6" data-testid="news-lineage-panel">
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
          <section aria-labelledby="lineage-summary-heading" className="rounded-xl border border-white/10 p-4">
            <h2 id="lineage-summary-heading" className="text-sm font-semibold">
              {t("summary.heading", {
                stories: t("count.stories", { count: report.clusters.length }),
                articles: t("count.articles", { count: report.articles.length }),
              })}
            </h2>
            <p className="mt-1 text-xs text-subtle">{t("summary.observedAt", { time: report.observedAt })}</p>
            <p className="mt-2 text-xs text-subtle">
              {t("summary.coverage", { state: t(`coverageState.${report.coverage.state}`), note: report.coverage.note })}
            </p>
            <p className="mt-2 text-xs text-subtle" data-testid="score-unchanged-notice">
              {t("summary.scoreUnchanged")}
            </p>
          </section>

          <section aria-labelledby="lineage-clusters-heading">
            <h2 id="lineage-clusters-heading" className="text-sm font-semibold">
              {t("clusters.heading")}
            </h2>
            <p className="mt-1 text-xs text-subtle">{t("clusters.hint")}</p>
            <div className="mt-3">
              <StoryClusters
                clusters={report.clusters}
                corroboration={report.corroboration}
                articles={report.articles}
                selectedClusterId={selectedClusterId}
                onSelect={(clusterId) => setSelectedClusterId(clusterId === selectedClusterId ? null : clusterId)}
              />
            </div>
          </section>

          <section aria-labelledby="lineage-corroboration-heading">
            <h2 id="lineage-corroboration-heading" className="text-sm font-semibold">
              {t("corroboration.heading")}
            </h2>
            <div className="mt-3">
              <CorroborationTable corroboration={report.corroboration} clusters={report.clusters} />
            </div>
          </section>

          <section aria-labelledby="lineage-timeline-heading">
            <h2 id="lineage-timeline-heading" className="text-sm font-semibold">
              {t("timeline.heading")}
            </h2>
            <div className="mt-3">
              <ClaimTimeline timeline={report.timeline} articles={report.articles} />
            </div>
          </section>

          <section aria-labelledby="lineage-evidence-heading">
            <h2 id="lineage-evidence-heading" className="text-sm font-semibold">
              {t("evidence.heading")}
            </h2>
            <div className="mt-3">
              <ArticleEvidence articles={report.articles} />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
