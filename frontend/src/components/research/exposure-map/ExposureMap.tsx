"use client";

import dynamic from "next/dynamic";

import { useEffect, useMemo, useRef, useState } from "react";
import { LiveRegion } from "@/components/a11y/LiveRegion";
import { WorkbenchEmpty, WorkbenchError, WorkbenchLoading } from "@/components/research/_kit/WorkbenchState";
import { useResearchMessages } from "@/i18n/research/client";
import { exposureMapMessages } from "@/i18n/research/catalogues/exposure-map";
import { ConcentrationPanel } from "./ConcentrationPanel";
import { CoveragePanel } from "./CoveragePanel";
import { DependencyTable } from "./DependencyTable";
import type { ExposureMap as Map_ } from "@/server/research/exposure-map/schema";

const ExposureGraph = dynamic(() => import("./ExposureGraph").then((module) => module.ExposureGraph), { ssr: false });

type FetchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; map: Map_; unmatchedDeclarations: Array<{ fromAssetKey: string; reason: string }> }
  | { status: "error"; code: string; message: string };

export type ExposureMapInput = {
  walletAddress: string;
  network: string;
  holdings: unknown[];
  relationships?: unknown[];
  observedAt?: string;
};

/**
 * Shared-exposure workbench.
 *
 * Given a wallet address it loads that wallet's current holdings and analyses
 * them; given an explicit `input` it analyses that instead, which is how tests
 * and the journey drive it without a portfolio provider.
 *
 * Relationship declarations are never discovered: this feature does not infer
 * provenance, so a wallet with no declarations produces a map that says so.
 *
 * The wrapper remounts the session component on any account or network change,
 * so nothing derived from a previous wallet can stay on screen; the generation
 * guard inside discards a response that resolves after the switch.
 */
export function ExposureMap(props: {
  input?: ExposureMapInput | null;
  walletAddress?: string | null;
  network?: string | null;
  endpoint?: string;
  portfolioEndpoint?: string;
}) {
  const wallet = props.input?.walletAddress ?? props.walletAddress ?? null;
  const network = props.input?.network ?? props.network ?? null;
  const sessionKey = `${(wallet ?? "anonymous").toLowerCase()}|${network ?? "unknown"}`;

  return (
    <ExposureSession
      key={sessionKey}
      sessionKey={sessionKey}
      input={props.input ?? null}
      walletAddress={wallet}
      network={network}
      endpoint={props.endpoint ?? "/api/insights/exposure-map"}
      portfolioEndpoint={props.portfolioEndpoint ?? "/api/portfolio"}
    />
  );
}

function ExposureSession({
  sessionKey,
  input,
  walletAddress,
  network,
  endpoint,
  portfolioEndpoint,
}: {
  sessionKey: string;
  input: ExposureMapInput | null;
  walletAddress: string | null;
  network: string | null;
  endpoint: string;
  portfolioEndpoint: string;
}) {
  const t = useResearchMessages(exposureMapMessages);
  const [state, setState] = useState<FetchState>({ status: "idle" });
  const [view, setView] = useState<"table" | "graph">("table");
  const generation = useRef(0);

  useEffect(() => {
    if (!input && !walletAddress) return;

    generation.current += 1;
    const requestGeneration = generation.current;

    Promise.resolve()
      .then(async () => {
        if (requestGeneration !== generation.current) return null;
        setState({ status: "loading" });

        let payload = input;

        if (!payload && walletAddress) {
          const chain = network ?? "stellar-pubnet";
          const query = new URLSearchParams({ walletAddress, chain });
          const portfolio = await fetch(`${portfolioEndpoint}?${query.toString()}`, { cache: "no-store" });

          if (requestGeneration !== generation.current) return null;

          if (!portfolio.ok) {
            setState({ status: "error", code: "portfolio_unavailable", message: t("error.portfolio") });
            return null;
          }

          const snapshot = await portfolio.json();

          if (requestGeneration !== generation.current) return null;

          payload = {
            walletAddress,
            network: chain,
            holdings: Array.isArray(snapshot?.holdings) ? snapshot.holdings : [],
            relationships: [],
            observedAt: typeof snapshot?.createdAt === "string" ? snapshot.createdAt : undefined,
          };
        }

        if (!payload) return null;

        return fetch(endpoint, {
          method: "POST",
          cache: "no-store",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
      })
      .then(async (response) => {
        if (!response || requestGeneration !== generation.current) return;

        const payload = await response.json();

        if (requestGeneration !== generation.current) return;

        if (!response.ok) {
          setState({
            status: "error",
            code: typeof payload?.error === "string" ? payload.error : "exposure_map_failed",
            message: typeof payload?.message === "string" ? payload.message : t("error.title"),
          });
          return;
        }

        setState({ status: "ready", map: payload.map, unmatchedDeclarations: payload.unmatchedDeclarations ?? [] });
      })
      .catch(() => {
        if (requestGeneration !== generation.current) return;
        setState({ status: "error", code: "network_error", message: t("error.network") });
      });

    return () => {
      generation.current += 1;
    };
  }, [endpoint, input, network, portfolioEndpoint, sessionKey, t, walletAddress]);

  const map = state.status === "ready" ? state.map : null;

  const labelFor = useMemo(() => {
    const index = new Map((map?.nodes ?? []).map((node) => [node.id, node]));
    return (nodeId: string) => {
      const node = index.get(nodeId);
      return node ? { label: node.label, totalMicroUsd: node.totalMicroUsd } : null;
    };
  }, [map]);

  const statusMessage =
    state.status === "loading"
      ? t("status.loading")
      : state.status === "error"
        ? t("status.failed", { message: state.message })
        : map
          ? t("status.ready", {
              groups: map.groups.length,
              holdings: map.coverage.holdingCount,
              state: t(`coverageState.${map.coverage.state}`),
            })
          : "";

  return (
    <div className="space-y-6" data-testid="exposure-map">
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

      {map ? (
        <>
          <section aria-labelledby="exposure-subject-heading" className="rounded-xl border border-white/10 p-4">
            <h2 id="exposure-subject-heading" className="text-sm font-semibold">
              {t("subject.heading", { count: map.groups.length, network: map.network })}
            </h2>
            <p className="mt-1 break-all font-mono text-[11px] text-subtle">{map.walletAddress}</p>
            <p className="mt-1 text-xs text-subtle">{t("subject.observedAt", { time: map.observedAt })}</p>
          </section>

          <section aria-labelledby="exposure-groups-heading">
            <h2 id="exposure-groups-heading" className="text-sm font-semibold">{t("groups.heading")}</h2>
            <div className="mt-3">
              <ConcentrationPanel groups={map.groups} />
            </div>
          </section>

          <section aria-labelledby="exposure-dependencies-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="exposure-dependencies-heading" className="text-sm font-semibold">{t("dependencies.heading")}</h2>
              <div role="group" aria-label={t("dependencies.viewLabel")} className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setView("table")}
                  aria-pressed={view === "table"}
                  className={`rounded-full border px-3 py-1.5 text-xs ${view === "table" ? "border-[var(--color-brand)]" : "border-white/15 text-subtle"}`}
                >
                  {t("dependencies.viewTable")}
                </button>
                <button
                  type="button"
                  onClick={() => setView("graph")}
                  aria-pressed={view === "graph"}
                  className={`rounded-full border px-3 py-1.5 text-xs ${view === "graph" ? "border-[var(--color-brand)]" : "border-white/15 text-subtle"}`}
                >
                  {t("dependencies.viewDiagram")}
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs text-subtle">
              {t("dependencies.note")}
            </p>
            <div className="mt-3 space-y-4">
              {view === "graph" ? <ExposureGraph nodes={map.nodes} edges={map.edges} /> : null}
              <DependencyTable edges={map.edges} labelFor={labelFor} />
            </div>
          </section>

          <CoveragePanel
            coverage={map.coverage}
            unresolved={map.unresolved}
            unmatchedDeclarations={state.status === "ready" ? state.unmatchedDeclarations : []}
          />
        </>
      ) : null}
    </div>
  );
}
