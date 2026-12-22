// In-memory rolling window of workbench request and provider-call samples.
//
// Like the API timing ring buffer in ../timing.ts, the window lives on
// `globalThis` and is therefore per server instance: it resets on deploy or
// restart and is not shared between instances. A sample holds a timestamp, a
// duration and a closed-set outcome only, keyed by workbench id and provider
// name. No address, asset identifier, query input, URL or error message is
// ever stored.

import {
  PROVIDER_CALL_OUTCOMES,
  WORKBENCH_OUTCOMES,
  type ProviderCallOutcome,
  type WorkbenchOutcome,
} from "./outcome";
import { isProviderName, type ProviderName } from "./providers";

export const WORKBENCH_METRICS_LIMITS = {
  /** Rolling window the dashboard aggregates over. */
  windowMs: 60 * 60_000,
  /** Short window used for the fast burn rate. */
  shortWindowMs: 5 * 60_000,
  /** Newest request samples kept per workbench inside the window. */
  maxRequestSamplesPerWorkbench: 1_000,
  /** Newest call samples kept per workbench and provider inside the window. */
  maxProviderSamplesPerSeries: 1_000,
  /** Upper bound on distinct workbench ids, so label cardinality stays bounded. */
  maxWorkbenches: 256,
} as const;

export type RequestSample = { at: number; durationMs: number; outcome: WorkbenchOutcome };
export type ProviderSample = { at: number; durationMs: number; outcome: ProviderCallOutcome };

type WorkbenchSeries = {
  requests: RequestSample[];
  providers: Map<ProviderName, ProviderSample[]>;
};

type WorkbenchMetricsState = {
  series: Map<string, WorkbenchSeries>;
  droppedSamples: number;
};

const holder = globalThis as typeof globalThis & {
  __goldenRaccoonWorkbenchMetrics?: WorkbenchMetricsState;
};

function getState(): WorkbenchMetricsState {
  holder.__goldenRaccoonWorkbenchMetrics ??= { series: new Map(), droppedSamples: 0 };
  return holder.__goldenRaccoonWorkbenchMetrics;
}

// Must start with a letter, so hex (0x...) and strkey-shaped values can never be an id.
const WORKBENCH_ID_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Workbench ids are short kebab-case slugs taken from code, never from request data. */
export function isWorkbenchId(value: unknown): value is string {
  return typeof value === "string" && value.length <= 64 && WORKBENCH_ID_RE.test(value);
}

function seriesFor(workbench: string): WorkbenchSeries | undefined {
  if (!isWorkbenchId(workbench)) return undefined;
  const state = getState();
  let series = state.series.get(workbench);
  if (!series) {
    if (state.series.size >= WORKBENCH_METRICS_LIMITS.maxWorkbenches) return undefined;
    series = { requests: [], providers: new Map() };
    state.series.set(workbench, series);
  }
  return series;
}

function sanitizeDuration(durationMs: number): number | undefined {
  if (!Number.isFinite(durationMs) || durationMs < 0) return undefined;
  return Math.round(durationMs * 100) / 100;
}

function trim<T extends { at: number }>(samples: T[], now: number, maxSamples: number) {
  const cutoff = now - WORKBENCH_METRICS_LIMITS.windowMs;
  let expired = 0;
  while (expired < samples.length && samples[expired].at < cutoff) expired += 1;
  const overflow = Math.max(0, samples.length - expired - maxSamples);
  if (expired + overflow > 0) samples.splice(0, expired + overflow);
}

/** Makes a workbench visible to the dashboard before it has served a request. */
export function registerWorkbench(workbench: string): boolean {
  return seriesFor(workbench) !== undefined;
}

export function recordWorkbenchRequest(
  workbench: string,
  sample: { durationMs: number; outcome: WorkbenchOutcome },
  now: number = Date.now(),
): boolean {
  const series = seriesFor(workbench);
  const durationMs = sanitizeDuration(sample.durationMs);
  if (!series || durationMs === undefined || !(WORKBENCH_OUTCOMES as readonly string[]).includes(sample.outcome)) {
    getState().droppedSamples += 1;
    return false;
  }
  series.requests.push({ at: now, durationMs, outcome: sample.outcome });
  trim(series.requests, now, WORKBENCH_METRICS_LIMITS.maxRequestSamplesPerWorkbench);
  return true;
}

export function recordProviderCall(
  workbench: string,
  sample: { provider: ProviderName; durationMs: number; outcome: ProviderCallOutcome },
  now: number = Date.now(),
): boolean {
  const series = seriesFor(workbench);
  const durationMs = sanitizeDuration(sample.durationMs);
  if (
    !series ||
    durationMs === undefined ||
    !isProviderName(sample.provider) ||
    !(PROVIDER_CALL_OUTCOMES as readonly string[]).includes(sample.outcome)
  ) {
    getState().droppedSamples += 1;
    return false;
  }
  let samples = series.providers.get(sample.provider);
  if (!samples) {
    samples = [];
    series.providers.set(sample.provider, samples);
  }
  samples.push({ at: now, durationMs, outcome: sample.outcome });
  trim(samples, now, WORKBENCH_METRICS_LIMITS.maxProviderSamplesPerSeries);
  return true;
}

export type WorkbenchWindow = {
  workbench: string;
  requests: RequestSample[];
  providers: Array<{ provider: ProviderName; calls: ProviderSample[] }>;
};

/** Returns the samples still inside the rolling window, per registered workbench. */
export function readWorkbenchWindows(now: number = Date.now()): WorkbenchWindow[] {
  const cutoff = now - WORKBENCH_METRICS_LIMITS.windowMs;
  const inWindow = <T extends { at: number }>(samples: T[]) => samples.filter((sample) => sample.at >= cutoff && sample.at <= now);

  return [...getState().series.entries()].map(([workbench, series]) => ({
    workbench,
    requests: inWindow(series.requests),
    providers: [...series.providers.entries()]
      .map(([provider, calls]) => ({ provider, calls: inWindow(calls) }))
      .filter((entry) => entry.calls.length > 0),
  }));
}

export function getDroppedSampleCount(): number {
  return getState().droppedSamples;
}

export function resetWorkbenchMetricsForTests() {
  holder.__goldenRaccoonWorkbenchMetrics = undefined;
}
