"use client";

import React, { useMemo, useState } from "react";
import type {
  WorkbenchMetricsRow,
  WorkbenchMetricsSnapshot,
  WorkbenchSloStatus,
} from "@/server/observability/workbenchMetrics/report";

type SortKey = "status" | "workbench" | "p95" | "errorRate" | "requests";
type SortDirection = "ascending" | "descending";

const STATUS_LABEL: Record<WorkbenchSloStatus, string> = {
  breaching: "Breaching",
  insufficient_data: "Insufficient data",
  healthy: "Healthy",
  no_data: "No data",
};

const STATUS_CLASS: Record<WorkbenchSloStatus, string> = {
  breaching: "text-red-300",
  insufficient_data: "text-amber-300",
  healthy: "text-emerald-300",
  no_data: "text-white/70",
};

const BREACH_LABEL = { error_rate: "error rate", latency_p95: "p95 latency" } as const;

const formatCount = (value: number) => value.toLocaleString("en-US");
const formatMs = (value: number) => `${Math.round(value).toLocaleString("en-US")} ms`;
const formatPercent = (value: number) => `${value.toFixed(2)}%`;

function statusText(row: WorkbenchMetricsRow) {
  if (row.status !== "breaching") return STATUS_LABEL[row.status];
  return `${STATUS_LABEL.breaching}: ${row.breaches.map((breach) => BREACH_LABEL[breach]).join(", ")}`;
}

function compareNullable(left: number | null, right: number | null) {
  // Rows without a value always sort last, whatever the direction.
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left - right;
}

function sortRows(rows: WorkbenchMetricsRow[], key: SortKey, direction: SortDirection) {
  // "status" keeps the server order, which is already worst-first.
  if (key === "status") return direction === "ascending" ? rows : [...rows].reverse();
  const sign = direction === "ascending" ? 1 : -1;
  return [...rows].sort((left, right) => {
    if (key === "workbench") return sign * left.workbench.localeCompare(right.workbench);
    if (key === "requests") return sign * (left.requests - right.requests);
    const [a, b] = key === "p95" ? [left.p95LatencyMs, right.p95LatencyMs] : [left.errorRate, right.errorRate];
    if (a === null || b === null) return compareNullable(a, b);
    return sign * (a - b);
  });
}

function SortableHeader(props: {
  label: string;
  sortKey: SortKey;
  active: SortKey;
  direction: SortDirection;
  onSort: (key: SortKey) => void;
}) {
  const isActive = props.active === props.sortKey;
  return (
    <th scope="col" aria-sort={isActive ? props.direction : "none"} className="px-3 py-2 text-left font-semibold">
      <button
        type="button"
        onClick={() => props.onSort(props.sortKey)}
        className="inline-flex min-h-6 items-center gap-1 rounded underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d9a441]"
      >
        {props.label}
        <span aria-hidden="true">{isActive ? (props.direction === "ascending" ? "▲" : "▼") : "↕"}</span>
        <span className="sr-only">
          {isActive ? `, sorted ${props.direction}` : ", not sorted"}. Activate to sort.
        </span>
      </button>
    </th>
  );
}

function ProviderBreakdown({ row }: { row: WorkbenchMetricsRow }) {
  if (row.providers.length === 0) return <span className="text-white/70">No provider calls</span>;
  const calls = row.providers.reduce((total, provider) => total + provider.calls, 0);
  return (
    <details>
      <summary className="cursor-pointer">
        {formatCount(calls)} {calls === 1 ? "call" : "calls"} · {row.providers.length}{" "}
        {row.providers.length === 1 ? "provider" : "providers"}
      </summary>
      <ul className="mt-2 space-y-1" aria-label={`Provider calls for ${row.workbench}`}>
        {row.providers.map((provider) => (
          <li key={provider.provider} data-testid={`provider-${row.workbench}-${provider.provider}`}>
            <code>{provider.provider}</code>: {formatCount(provider.calls)} {provider.calls === 1 ? "call" : "calls"},{" "}
            {formatPercent(provider.errorRate)} failed, p95 {formatMs(provider.p95LatencyMs)}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Per-workbench p95 latency, error rate and SLO status. Presentational: takes an already loaded snapshot. */
export function WorkbenchMetricsTable({ snapshot }: { snapshot: WorkbenchMetricsSnapshot }) {
  const [sortKey, setSortKey] = useState<SortKey>("status");
  const [direction, setDirection] = useState<SortDirection>("ascending");

  const rows = useMemo(() => sortRows(snapshot.workbenches, sortKey, direction), [snapshot.workbenches, sortKey, direction]);

  const onSort = (key: SortKey) => {
    if (key === sortKey) {
      setDirection((current) => (current === "ascending" ? "descending" : "ascending"));
      return;
    }
    setSortKey(key);
    // Text and "worst first" start ascending; numeric columns start with the largest value.
    setDirection(key === "status" || key === "workbench" ? "ascending" : "descending");
  };

  const errorBudget = 100 - snapshot.slo.availabilityTarget;

  if (rows.length === 0) {
    return (
      <p className="mt-4 text-sm text-white/70" data-testid="workbench-metrics-empty">
        No data: no workbench has served a request on this instance yet.
      </p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Workbench latency and error metrics table">
      <table className="w-full min-w-[56rem] border-collapse text-sm text-white/80" data-testid="workbench-metrics-table">
        <caption className="pb-3 text-left text-xs leading-5 text-white/70">
          p95 latency and error rate per workbench over the last {snapshot.windowMinutes} minutes on this server instance,
          worst first by default. Latency and error rate exclude client errors and rate-limited requests. Objective per
          workbench: p95 at most {formatMs(snapshot.slo.latencyP95TargetMs)} and at most {formatPercent(errorBudget)} failed
          requests.
        </caption>
        <thead className="border-b border-white/15 text-xs text-white">
          <tr>
            <SortableHeader label="Workbench" sortKey="workbench" active={sortKey} direction={direction} onSort={onSort} />
            <SortableHeader label="SLO status" sortKey="status" active={sortKey} direction={direction} onSort={onSort} />
            <SortableHeader label="p95 latency" sortKey="p95" active={sortKey} direction={direction} onSort={onSort} />
            <SortableHeader label="Error rate" sortKey="errorRate" active={sortKey} direction={direction} onSort={onSort} />
            <SortableHeader label="Requests" sortKey="requests" active={sortKey} direction={direction} onSort={onSort} />
            <th scope="col" className="px-3 py-2 text-left font-semibold">
              SLO target
            </th>
            <th scope="col" className="px-3 py-2 text-left font-semibold">
              Provider calls
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.workbench} className="border-b border-white/10 align-top" data-testid={`workbench-row-${row.workbench}`}>
              <th scope="row" className="px-3 py-2 text-left font-medium text-white">
                <code>{row.workbench}</code>
              </th>
              <td className={`px-3 py-2 font-semibold ${STATUS_CLASS[row.status]}`} data-testid={`status-${row.workbench}`}>
                {statusText(row)}
              </td>
              <td className="px-3 py-2" data-testid={`p95-${row.workbench}`}>
                {row.p95LatencyMs === null ? (
                  "No data"
                ) : (
                  <>
                    {formatMs(row.p95LatencyMs)}
                    {row.slo.latencyEvaluated ? null : (
                      <span className="block text-xs text-white/70">
                        low sample (n={formatCount(row.eligibleRequests)}), not judged
                      </span>
                    )}
                  </>
                )}
              </td>
              <td className="px-3 py-2" data-testid={`error-rate-${row.workbench}`}>
                {row.errorRate === null ? (
                  "No data"
                ) : (
                  <>
                    {formatPercent(row.errorRate)}
                    <span className="block text-xs text-white/70">
                      {formatCount(row.failures)} of {formatCount(row.eligibleRequests)} failed
                      {row.slo.availabilityEvaluated ? "" : ", not judged"}
                    </span>
                  </>
                )}
              </td>
              <td className="px-3 py-2" data-testid={`requests-${row.workbench}`}>
                {formatCount(row.requests)}
                {row.requests > row.eligibleRequests ? (
                  <span className="block text-xs text-white/70">
                    {formatCount(row.requests - row.eligibleRequests)} client-caused, excluded
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-2">
                p95 ≤ {formatMs(row.slo.latencyP95TargetMs)}
                <span className="block">errors ≤ {formatPercent(100 - row.slo.availabilityTarget)}</span>
              </td>
              <td className="px-3 py-2">
                <ProviderBreakdown row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
