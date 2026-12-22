// Per-workbench aggregation: p95 latency, error rate and SLO status over the
// rolling window kept in ./store.ts.

import { calculateSlo, type SloDefinition } from "../slo";
import { summarizePercentiles } from "../timing";
import {
  CLIENT_CAUSED_OUTCOMES,
  PROVIDER_CALL_OUTCOMES,
  PROVIDER_FAILURE_OUTCOMES,
  SERVER_FAILURE_OUTCOMES,
  WORKBENCH_OUTCOMES,
  type ProviderCallOutcome,
  type WorkbenchOutcome,
} from "./outcome";
import type { ProviderName } from "./providers";
import {
  WORKBENCH_METRICS_LIMITS,
  getDroppedSampleCount,
  readWorkbenchWindows,
  type ProviderSample,
  type RequestSample,
} from "./store";

/** Default objectives applied to every workbench. */
export const WORKBENCH_SLO = {
  /** Share of eligible requests that must not fail server-side, in percent. */
  availabilityTarget: 99.0,
  /** p95 latency objective for eligible requests. */
  latencyP95TargetMs: 5_000,
  /** Below this many eligible requests the p95 is reported but not judged. */
  minLatencySamples: 20,
  /** Below this many eligible requests the error rate is reported but not judged (MIN_SAMPLE in ../slo.ts). */
  minAvailabilitySamples: 100,
} as const;

export type WorkbenchSloStatus = "breaching" | "insufficient_data" | "healthy" | "no_data";
export type WorkbenchSloBreach = "error_rate" | "latency_p95";

export type ProviderCallSummary = {
  provider: ProviderName;
  calls: number;
  failures: number;
  /** Failed calls as a percentage of calls. */
  errorRate: number;
  p95LatencyMs: number;
  outcomes: Record<ProviderCallOutcome, number>;
};

export type WorkbenchMetricsRow = {
  workbench: string;
  /** Every request recorded in the window, including client-caused ones. */
  requests: number;
  /** Requests that count towards latency and error rate (client errors and rate limits excluded). */
  eligibleRequests: number;
  failures: number;
  outcomes: Record<WorkbenchOutcome, number>;
  /** Nearest-rank percentiles over eligible requests; `null` when there are none. */
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
  /** Server-side failures as a percentage of eligible requests; `null` when there are none. */
  errorRate: number | null;
  slo: {
    availabilityTarget: number;
    latencyP95TargetMs: number;
    /** Availability SLI in percent; `null` below the minimum sample size. */
    sli: number | null;
    burnRateShort: number | null;
    burnRateLong: number | null;
    availabilityEvaluated: boolean;
    latencyEvaluated: boolean;
  };
  status: WorkbenchSloStatus;
  breaches: WorkbenchSloBreach[];
  providers: ProviderCallSummary[];
};

export type WorkbenchMetricsSnapshot = {
  generatedAt: string;
  /** Samples are held in process memory, so the numbers describe one server instance. */
  scope: "instance";
  windowMinutes: number;
  shortWindowMinutes: number;
  percentileMethod: "nearest-rank";
  slo: typeof WORKBENCH_SLO;
  limits: { maxRequestSamplesPerWorkbench: number; maxProviderSamplesPerSeries: number };
  droppedSamples: number;
  workbenches: WorkbenchMetricsRow[];
};

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function countBy<T extends string>(keys: readonly T[], values: T[]): Record<T, number> {
  const counts = Object.fromEntries(keys.map((key) => [key, 0])) as Record<T, number>;
  for (const value of values) counts[value] += 1;
  return counts;
}

function summarizeProvider(provider: ProviderName, calls: ProviderSample[]): ProviderCallSummary {
  const failures = calls.filter((call) => PROVIDER_FAILURE_OUTCOMES.has(call.outcome)).length;
  return {
    provider,
    calls: calls.length,
    failures,
    errorRate: round((failures / calls.length) * 100),
    p95LatencyMs: summarizePercentiles(calls.map((call) => call.durationMs)).p95,
    outcomes: countBy(PROVIDER_CALL_OUTCOMES, calls.map((call) => call.outcome)),
  };
}

const availabilityDefinition = (workbench: string): SloDefinition => ({
  id: `slo-workbench-${workbench}`,
  name: `${workbench} availability`,
  target: WORKBENCH_SLO.availabilityTarget,
  windowDays: WORKBENCH_METRICS_LIMITS.windowMs / 86_400_000,
});

export function summarizeWorkbench(
  workbench: string,
  requests: RequestSample[],
  providers: Array<{ provider: ProviderName; calls: ProviderSample[] }>,
  now: number,
): WorkbenchMetricsRow {
  const eligible = requests.filter((sample) => !CLIENT_CAUSED_OUTCOMES.has(sample.outcome));
  const failures = eligible.filter((sample) => SERVER_FAILURE_OUTCOMES.has(sample.outcome)).length;
  const shortCutoff = now - WORKBENCH_METRICS_LIMITS.shortWindowMs;
  const shortEligible = eligible.filter((sample) => sample.at >= shortCutoff);
  const shortFailures = shortEligible.filter((sample) => SERVER_FAILURE_OUTCOMES.has(sample.outcome)).length;

  const latency = eligible.length > 0 ? summarizePercentiles(eligible.map((sample) => sample.durationMs)) : null;
  const errorRate = eligible.length > 0 ? round((failures / eligible.length) * 100) : null;
  const availability = calculateSlo(
    availabilityDefinition(workbench),
    eligible.length - failures,
    eligible.length,
    shortEligible.length - shortFailures,
    shortEligible.length,
  );

  const availabilityEvaluated = !availability.insufficientData;
  const latencyEvaluated = eligible.length >= WORKBENCH_SLO.minLatencySamples;

  const breaches: WorkbenchSloBreach[] = [];
  if (availabilityEvaluated && availability.sli !== null && availability.sli < WORKBENCH_SLO.availabilityTarget) {
    breaches.push("error_rate");
  }
  if (latencyEvaluated && latency && latency.p95 > WORKBENCH_SLO.latencyP95TargetMs) breaches.push("latency_p95");

  let status: WorkbenchSloStatus;
  if (requests.length === 0) status = "no_data";
  else if (breaches.length > 0) status = "breaching";
  else if (availabilityEvaluated && latencyEvaluated) status = "healthy";
  else status = "insufficient_data";

  return {
    workbench,
    requests: requests.length,
    eligibleRequests: eligible.length,
    failures,
    outcomes: countBy(WORKBENCH_OUTCOMES, requests.map((sample) => sample.outcome)),
    p50LatencyMs: latency ? latency.p50 : null,
    p95LatencyMs: latency ? latency.p95 : null,
    errorRate,
    slo: {
      availabilityTarget: WORKBENCH_SLO.availabilityTarget,
      latencyP95TargetMs: WORKBENCH_SLO.latencyP95TargetMs,
      sli: availability.sli === null ? null : round(availability.sli),
      burnRateShort: availability.burnRateShort === null ? null : round(availability.burnRateShort),
      burnRateLong: availability.burnRateLong === null ? null : round(availability.burnRateLong),
      availabilityEvaluated,
      latencyEvaluated,
    },
    status,
    breaches,
    providers: providers
      .map((entry) => summarizeProvider(entry.provider, entry.calls))
      .sort((left, right) => right.errorRate - left.errorRate || right.calls - left.calls || left.provider.localeCompare(right.provider)),
  };
}

const STATUS_RANK: Record<WorkbenchSloStatus, number> = { breaching: 0, insufficient_data: 1, healthy: 2, no_data: 3 };

/** Orders rows worst-first: SLO status, then error rate, then p95 latency, then id. */
export function compareWorstFirst(left: WorkbenchMetricsRow, right: WorkbenchMetricsRow): number {
  return (
    STATUS_RANK[left.status] - STATUS_RANK[right.status] ||
    (right.errorRate ?? -1) - (left.errorRate ?? -1) ||
    (right.p95LatencyMs ?? -1) - (left.p95LatencyMs ?? -1) ||
    left.workbench.localeCompare(right.workbench)
  );
}

export function getWorkbenchMetricsSnapshot(now: number = Date.now()): WorkbenchMetricsSnapshot {
  return {
    generatedAt: new Date(now).toISOString(),
    scope: "instance",
    windowMinutes: WORKBENCH_METRICS_LIMITS.windowMs / 60_000,
    shortWindowMinutes: WORKBENCH_METRICS_LIMITS.shortWindowMs / 60_000,
    percentileMethod: "nearest-rank",
    slo: WORKBENCH_SLO,
    limits: {
      maxRequestSamplesPerWorkbench: WORKBENCH_METRICS_LIMITS.maxRequestSamplesPerWorkbench,
      maxProviderSamplesPerSeries: WORKBENCH_METRICS_LIMITS.maxProviderSamplesPerSeries,
    },
    droppedSamples: getDroppedSampleCount(),
    workbenches: readWorkbenchWindows(now)
      .map((window) => summarizeWorkbench(window.workbench, window.requests, window.providers, now))
      .sort(compareWorstFirst),
  };
}
