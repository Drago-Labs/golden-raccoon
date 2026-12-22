// frontend/src/components/OperationsSloPanel.tsx
"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Activity, Gauge } from "lucide-react";
import { WorkbenchMetricsTable } from "@/components/operations/WorkbenchMetricsTable";
import type { WorkbenchMetricsSnapshot } from "@/server/observability/workbenchMetrics/report";

export const WORKBENCH_METRICS_ENDPOINT = "/api/ops/workbench-metrics";

type WorkbenchMetricsState =
  | { phase: "loading" }
  | { phase: "ready"; snapshot: WorkbenchMetricsSnapshot }
  | { phase: "forbidden" }
  | { phase: "error" };

async function fetchWorkbenchMetrics(endpoint: string): Promise<WorkbenchMetricsState> {
  try {
    const response = await fetch(endpoint, { cache: "no-store" });
    if (response.status === 401 || response.status === 403) return { phase: "forbidden" };
    if (!response.ok) return { phase: "error" };
    return { phase: "ready", snapshot: (await response.json()) as WorkbenchMetricsSnapshot };
  } catch {
    return { phase: "error" };
  }
}

function WorkbenchMetricsSection({ endpoint }: { endpoint: string }) {
  const [state, setState] = useState<WorkbenchMetricsState>({ phase: "loading" });

  useEffect(() => {
    let active = true;
    fetchWorkbenchMetrics(endpoint).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [endpoint]);

  const load = () => fetchWorkbenchMetrics(endpoint).then(setState);

  return (
    <section className="rounded-lg border border-white/10 bg-white/6 p-5" aria-labelledby="workbench-metrics-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="workbench-metrics-heading" className="flex items-center gap-2 text-sm font-semibold text-white">
          <Gauge className="h-4 w-4 text-[#d9a441]" aria-hidden="true" />
          Workbench latency and errors
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          className="min-h-6 rounded-md border border-white/20 px-3 py-1 text-xs font-semibold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d9a441]"
        >
          Refresh workbench metrics
        </button>
      </div>
      <div role="status" aria-live="polite">
        {state.phase === "loading" ? <p className="mt-4 text-sm text-white/70">Loading workbench metrics...</p> : null}
        {state.phase === "forbidden" ? (
          <p className="mt-4 text-sm text-white/70">
            Workbench metrics need a wallet session with the operations:read capability. Connect a wallet, then refresh.
          </p>
        ) : null}
        {state.phase === "error" ? (
          <p className="mt-4 text-sm text-white/70">Workbench metrics could not be loaded. Use refresh to try again.</p>
        ) : null}
        {state.phase === "ready" ? (
          <p className="mt-2 text-xs text-white/70">
            Updated {new Date(state.snapshot.generatedAt).toLocaleTimeString()}. In-memory per server instance; resets on
            restart or deploy.
          </p>
        ) : null}
      </div>
      {state.phase === "ready" ? <WorkbenchMetricsTable snapshot={state.snapshot} /> : null}
    </section>
  );
}

export type OperationsSloPanelProps = {
  /**
   * Endpoint serving the per-workbench metrics snapshot. Defaults to the
   * operations route; pass `null` to render the SLO panel without the
   * per-workbench section.
   */
  workbenchMetricsEndpoint?: string | null;
};

export function OperationsSloPanel({ workbenchMetricsEndpoint = WORKBENCH_METRICS_ENDPOINT }: OperationsSloPanelProps = {}) {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => setData(data))
      .catch((err) => console.error(err));
  }, []);

  const workbenchMetrics = workbenchMetricsEndpoint ? <WorkbenchMetricsSection endpoint={workbenchMetricsEndpoint} /> : null;

  if (!data) {
    return (
      <div className="mt-8 space-y-8">
        <div className="p-4 border border-white/10 rounded-lg">Loading SLOs...</div>
        {workbenchMetrics}
      </div>
    );
  }

  const { slos = [], incidentTimeline = [] } = data;

  return (
    <div className="mt-8 space-y-8">
      <section className="rounded-lg border border-white/10 bg-white/6 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Activity className="h-4 w-4 text-[#d9a441]" />
          SLO Error Budgets
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {slos.map((slo: any) => (
            <div key={slo.id} className="rounded-md bg-black/24 p-4">
              <h3 className="text-white font-medium text-sm">{slo.name}</h3>
              <div className="mt-2 text-sm text-white/70">
                Target: {slo.target}%<br/>
                {slo.insufficientData ? (
                  <span className="text-yellow-400">Insufficient Data</span>
                ) : (
                  <>
                    Current SLI: {slo.sli?.toFixed(2)}%<br/>
                    Short Window Burn: {slo.burnRateShort?.toFixed(2)}x<br/>
                    Long Window Burn: {slo.burnRateLong?.toFixed(2)}x
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {workbenchMetrics}

      <section className="rounded-lg border border-white/10 bg-white/6 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <AlertTriangle className="h-4 w-4 text-[#d9a441]" />
          Incident Timeline
        </div>
        <div className="mt-5 space-y-3">
          {incidentTimeline.length === 0 ? (
            <div className="text-sm text-white/50">No incidents to display.</div>
          ) : (
            incidentTimeline.map((ev: any) => (
              <div key={ev.id} className="p-3 bg-black/24 rounded-md text-sm">
                <div className="text-white font-medium capitalize">{ev.type}</div>
                <div className="text-white/60 mt-1">{ev.description}</div>
                <div className="text-xs text-white/40 mt-2">{new Date(ev.timestamp).toLocaleString()}</div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
