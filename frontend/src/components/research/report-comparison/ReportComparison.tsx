"use client";

import { useEffect, useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { reportComparisonMessages } from "@/i18n/research/catalogues/report-comparison";
import { FactorChanges } from "./FactorChanges";
import { ScoreDeltaTable } from "./ScoreDeltaTable";
import { SnapshotSelector } from "./SnapshotSelector";
import { SourceChanges } from "./SourceChanges";
import type { ReportComparison as Comparison } from "@/server/research/report-comparison/schema";

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; comparison: Comparison }
  | { status: "error"; code: string; message: string };

/**
 * Snapshot comparison workspace.
 *
 * The wrapper remounts the session component whenever the active account or
 * network changes, so no comparison derived from a previous wallet session can
 * remain on screen, and a response that resolves after the switch is discarded
 * by the generation guard inside.
 */
export function ReportComparison(props: {
  account?: string | null;
  network?: string | null;
  initialLeftId?: string;
  initialRightId?: string;
  endpoint?: string;
}) {
  const sessionKey = `${(props.account ?? "anonymous").toLowerCase()}|${props.network ?? "unknown"}`;

  return (
    <ComparisonSession
      key={sessionKey}
      sessionKey={sessionKey}
      initialLeftId={props.initialLeftId}
      initialRightId={props.initialRightId}
      endpoint={props.endpoint ?? "/api/insights/report-comparison"}
    />
  );
}

function ComparisonSession({
  sessionKey,
  initialLeftId,
  initialRightId,
  endpoint,
}: {
  sessionKey: string;
  initialLeftId?: string;
  initialRightId?: string;
  endpoint: string;
}) {
  const t = useResearchMessages(reportComparisonMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const [showUnchanged, setShowUnchanged] = useState(false);
  const [pending, setPending] = useState<{ leftId: string; rightId: string } | null>(
    initialLeftId && initialRightId ? { leftId: initialLeftId, rightId: initialRightId } : null,
  );
  const generation = useRef(0);

  useEffect(() => {
    if (!pending) return;

    generation.current += 1;
    const requestGeneration = generation.current;
    const query = new URLSearchParams({ leftId: pending.leftId, rightId: pending.rightId });

    Promise.resolve()
      .then(() => {
        if (requestGeneration !== generation.current) return null;
        setState({ status: "loading" });
        return fetch(`${endpoint}?${query.toString()}`, { cache: "no-store" });
      })
      .then(async (response) => {
        if (!response || requestGeneration !== generation.current) return;

        const payload = await response.json();

        if (requestGeneration !== generation.current) return;

        if (!response.ok) {
          setState({
            status: "error",
            code: typeof payload?.error === "string" ? payload.error : "comparison_failed",
            message: typeof payload?.message === "string" ? payload.message : t("error.fallback"),
          });
          return;
        }

        setState({ status: "ready", comparison: payload.comparison });
      })
      .catch(() => {
        if (requestGeneration !== generation.current) return;
        setState({ status: "error", code: "network_error", message: t("error.network") });
      });

    return () => {
      generation.current += 1;
    };
  }, [endpoint, pending, sessionKey, t]);

  const comparison = state.status === "ready" ? state.comparison : null;
  const leftLabel = comparison ? t("label.earlierAt", { time: comparison.left.generatedAt }) : t("label.earlier");
  const rightLabel = comparison ? t("label.laterAt", { time: comparison.right.generatedAt }) : t("label.later");

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : comparison
          ? comparison.materiallyIdentical
            ? t("status.identical")
            : t("status.ready", { changed: comparison.coverage.changedFactors, lost: comparison.coverage.lostSources })
          : "";

  return (
    <div className="space-y-6" data-testid="report-comparison">
      <LiveRegion message={statusMessage} />

      <section aria-labelledby="comparison-selector-heading" className="rounded-xl border border-white/10 p-4">
        <h2 id="comparison-selector-heading" className="text-sm font-semibold">
          {t("selector.heading")}
        </h2>
        <div className="mt-3">
          <SnapshotSelector
            initialLeftId={initialLeftId}
            initialRightId={initialRightId}
            busy={state.status === "loading"}
            onCompare={(leftId, rightId) => setPending({ leftId, rightId })}
          />
        </div>
      </section>

      {state.status === "idle" ? (
        <WorkbenchEmpty>{t("state.idle")}</WorkbenchEmpty>
      ) : null}

      {state.status === "loading" ? (
        <WorkbenchLoading>{t("state.loading")}</WorkbenchLoading>
      ) : null}

      {state.status === "error" ? (
        <WorkbenchError title={t("error.title")} message={state.message} code={state.code} />
      ) : null}

      {comparison ? (
        <>
          <section aria-labelledby="comparison-subject-heading" className="rounded-xl border border-white/10 p-4">
            <h2 id="comparison-subject-heading" className="text-sm font-semibold">
              {t("subject.heading", { symbol: comparison.asset.symbol, network: comparison.asset.network })}
            </h2>
            <p className="mt-1 break-all font-mono text-[11px] text-subtle">{comparison.asset.identityKey}</p>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <dt className="text-subtle">{t("subject.earlier")}</dt>
                <dd>
                  {comparison.left.generatedAt}
                  <span className="block break-all font-mono text-[11px] text-subtle">{comparison.left.snapshotId}</span>
                </dd>
              </div>
              <div>
                <dt className="text-subtle">{t("subject.later")}</dt>
                <dd>
                  {comparison.right.generatedAt}
                  <span className="block break-all font-mono text-[11px] text-subtle">{comparison.right.snapshotId}</span>
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-subtle">
              {t("subject.coverage", {
                state: t(`coverageState.${comparison.coverage.state}`),
                note: comparison.coverage.note,
              })}
            </p>
            {comparison.comparability.caveats.length > 0 ? (
              <ul className="mt-2 list-disc pl-5 text-xs text-subtle">
                {comparison.comparability.caveats.map((caveat) => (
                  <li key={caveat}>{caveat}</li>
                ))}
              </ul>
            ) : null}
            {comparison.materiallyIdentical ? (
              <p className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-xs" data-testid="materially-identical">
                {t("subject.identical")}
              </p>
            ) : null}
          </section>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={showUnchanged}
              onChange={(event) => setShowUnchanged(event.target.checked)}
              className="h-4 w-4"
            />
            {t("showUnchanged")}
          </label>

          <section aria-labelledby="comparison-scores-heading">
            <h2 id="comparison-scores-heading" className="text-sm font-semibold">{t("scores.heading")}</h2>
            <div className="mt-3">
              <ScoreDeltaTable scores={comparison.scores} verdict={comparison.verdict} leftLabel={leftLabel} rightLabel={rightLabel} />
            </div>
          </section>

          <section aria-labelledby="comparison-factors-heading">
            <h2 id="comparison-factors-heading" className="text-sm font-semibold">{t("factors.heading")}</h2>
            <div className="mt-3">
              <FactorChanges factors={comparison.factors} leftLabel={leftLabel} rightLabel={rightLabel} showUnchanged={showUnchanged} />
            </div>
          </section>

          <section aria-labelledby="comparison-sources-heading">
            <h2 id="comparison-sources-heading" className="text-sm font-semibold">{t("sources.heading")}</h2>
            <div className="mt-3">
              <SourceChanges sources={comparison.sources} leftLabel={leftLabel} rightLabel={rightLabel} showUnchanged={showUnchanged} />
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
