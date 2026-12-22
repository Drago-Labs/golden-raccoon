"use client";

import dynamic from "next/dynamic";

import { useEffect, useMemo, useRef, useState } from "react";
import { WorkbenchEvidenceDownload } from "@/components/WorkbenchEvidenceDownload";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { liquidityDepthMessages } from "@/i18n/research/catalogues/liquidity-depth";
import { CoverageNotice } from "./CoverageNotice";
import { SizeLadder } from "./SizeLadder";
import { VenueSelector } from "./VenueSelector";
import type { LiquidityReport } from "@/server/research/liquidity-depth/schema";

const DepthChart = dynamic(() => import("./DepthChart").then((module) => module.DepthChart), { ssr: false });

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; report: LiquidityReport }
  | { status: "error"; code: string; message: string };

export type LiquidityInput = {
  side?: "buy_base" | "sell_base";
  venues: unknown[];
  ladder: string[];
  now?: string;
};

/**
 * Liquidity depth workbench.
 *
 * The wrapper remounts the session component whenever the wallet or network
 * changes, so no analysis derived from a previous session survives; the
 * generation guard inside discards a response that resolves after the switch.
 */
export function LiquidityWorkbench(props: {
  input?: LiquidityInput | null;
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
      endpoint={props.endpoint ?? "/api/insights/liquidity-depth"}
    />
  );
}

function WorkbenchSession({
  sessionKey,
  input,
  endpoint,
}: {
  sessionKey: string;
  input: LiquidityInput | null;
  endpoint: string;
}) {
  const t = useResearchMessages(liquidityDepthMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const [selectedVenueId, setSelectedVenueId] = useState<string | null>(null);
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
            code: typeof payload?.error === "string" ? payload.error : "liquidity_analysis_failed",
            message: typeof payload?.message === "string" ? payload.message : t("error.title"),
          });
          return;
        }

        setState({ status: "ready", report: payload.report });
        setSelectedVenueId(payload.report?.venues?.[0]?.venue?.venueId ?? null);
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

  const selected = useMemo(() => {
    if (!report) return null;
    return report.venues.find((venue) => venue.venue.venueId === selectedVenueId) ?? report.venues[0] ?? null;
  }, [report, selectedVenueId]);

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : report
          ? t("status.ready", { count: report.venues.length, state: t(`coverageState.${report.coverage.state}`) })
          : "";

  return (
    <div className="space-y-6" data-testid="liquidity-workbench">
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
          <WorkbenchEvidenceDownload workbench="liquidity-depth" input={input} result={report} />
          <section aria-labelledby="liquidity-venues-heading">
            <h2 id="liquidity-venues-heading" className="text-sm font-semibold">
              {t("venues.heading", { count: report.venues.length })}
            </h2>
            <div className="mt-3">
              <VenueSelector venues={report.venues} selectedVenueId={selected?.venue.venueId ?? null} onSelect={setSelectedVenueId} />
            </div>
          </section>

          {selected ? (
            <>
              <section aria-labelledby="liquidity-snapshot-heading" className="rounded-xl border border-white/10 p-4">
                <h2 id="liquidity-snapshot-heading" className="text-sm font-semibold">
                  {selected.venue.label}
                </h2>
                <dl className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-subtle">{t("snapshot.pair")}</dt>
                    <dd>
                      {selected.venue.base.symbol}/{selected.venue.quote.symbol}
                      <span className="block break-all font-mono text-[11px] text-subtle">
                        {selected.venue.base.identityKey}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-subtle">{t("snapshot.observed")}</dt>
                    <dd>
                      {selected.venue.observedAt}
                      <span className="block text-subtle">
                        {selected.venue.ledgerOrBlock
                          ? t("snapshot.ledgerOrBlock", { value: selected.venue.ledgerOrBlock })
                          : t("snapshot.noLedgerOrBlock")}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-subtle">{t("snapshot.bestPrice")}</dt>
                    <dd className="tabular-nums">{selected.bestPrice ?? t("notDerivable")}</dd>
                  </div>
                  <div>
                    <dt className="text-subtle">{t("snapshot.visibleDepth")}</dt>
                    <dd className="tabular-nums">
                      {t("snapshot.baseUnits", { amount: selected.visibleBaseDepth, symbol: selected.venue.base.symbol })}
                    </dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="liquidity-ladder-heading">
                <h2 id="liquidity-ladder-heading" className="text-sm font-semibold">{t("ladder.heading")}</h2>
                <div className="mt-3">
                  <SizeLadder ladder={selected.ladder} base={selected.venue.base} quote={selected.venue.quote} />
                </div>
              </section>

              <section aria-labelledby="liquidity-chart-heading">
                <h2 id="liquidity-chart-heading" className="text-sm font-semibold">{t("chart.heading")}</h2>
                <p className="mt-1 text-xs text-subtle">{t("chart.note")}</p>
                <div className="mt-3">
                  <DepthChart levels={selected.levels} base={selected.venue.base} />
                </div>
              </section>
            </>
          ) : null}

          <CoverageNotice coverage={report.coverage} venue={selected} />
        </>
      ) : null}
    </div>
  );
}
