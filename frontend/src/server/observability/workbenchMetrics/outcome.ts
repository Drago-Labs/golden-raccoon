// Outcome classification for workbench requests and provider calls.
//
// Outcomes are a closed set so they are safe to use as metric labels. Error
// messages, request inputs and response bodies are never stored: only the
// short machine-readable `code` of the repo's typed errors is inspected.

export const WORKBENCH_OUTCOMES = [
  "success",
  "client_error",
  "rate_limited",
  "provider_error",
  "timeout",
  "internal_error",
] as const;

export type WorkbenchOutcome = (typeof WORKBENCH_OUTCOMES)[number];

/** Outcomes caused by the caller. They never count against the error-rate SLO. */
export const CLIENT_CAUSED_OUTCOMES: ReadonlySet<WorkbenchOutcome> = new Set(["client_error", "rate_limited"]);

/** Outcomes that burn the per-workbench error budget. */
export const SERVER_FAILURE_OUTCOMES: ReadonlySet<WorkbenchOutcome> = new Set(["provider_error", "timeout", "internal_error"]);

export const PROVIDER_CALL_OUTCOMES = ["ok", "http_4xx", "throttled", "http_5xx", "network_error", "timeout"] as const;

export type ProviderCallOutcome = (typeof PROVIDER_CALL_OUTCOMES)[number];

/** Provider outcomes that count as a provider failure. A 4xx (for example "account not found") does not. */
export const PROVIDER_FAILURE_OUTCOMES: ReadonlySet<ProviderCallOutcome> = new Set(["throttled", "http_5xx", "network_error", "timeout"]);

const TIMEOUT_CODES = new Set(["timeout", "timed_out", "provider_timeout", "deadline_exceeded"]);

const PROVIDER_CODES = new Set([
  "provider_unavailable",
  "provider_error",
  "unavailable",
  "upstream_error",
  "upstream_unavailable",
  "domain_unreachable",
  "dns_failure",
  "http_error",
  "malformed_response",
  "spec_unavailable",
  // A typed `rate_limited` error means an upstream throttled us. The route's
  // own limiter answers with HTTP 429, which is classified before codes.
  "rate_limited",
]);

function normalizeCode(code: unknown): string | undefined {
  return typeof code === "string" && code.length > 0 && code.length <= 64 ? code.trim().toLowerCase() : undefined;
}

/** Maps a typed error code to an outcome, or `undefined` when the code alone is not conclusive. */
export function outcomeFromErrorCode(code: unknown): WorkbenchOutcome | undefined {
  const normalized = normalizeCode(code);
  if (!normalized) return undefined;
  if (TIMEOUT_CODES.has(normalized) || normalized.endsWith("_timeout")) return "timeout";
  if (PROVIDER_CODES.has(normalized) || normalized.endsWith("_unavailable") || normalized.startsWith("provider_")) {
    return "provider_error";
  }
  return undefined;
}

function isTimeoutError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

/**
 * Classifies an HTTP response produced by a workbench route.
 *
 * `errorCode` is the `error` field of a JSON error body when one is present.
 * It refines the status because several routes map a typed `timeout` or
 * `provider_unavailable` error onto a generic 400.
 */
export function classifyHttpOutcome(status: number, errorCode?: unknown): WorkbenchOutcome {
  if (status >= 200 && status < 400) return "success";
  if (status === 429) return "rate_limited";

  const fromCode = outcomeFromErrorCode(errorCode);
  if (fromCode) return fromCode;

  if (status === 408 || status === 504) return "timeout";
  if (status >= 400 && status < 500) return "client_error";
  if (status === 502 || status === 503) return "provider_error";
  return "internal_error";
}

const CLIENT_ERROR_CODE_RE = /^(?:invalid_|unsupported_|unknown_|malformed_)|(?:_not_found|_too_large|_mismatch)$/;
const CLIENT_ERROR_CODES = new Set([
  "not_found",
  "invalid",
  "unsupported",
  "oversized",
  "conflict",
  "validation_error",
  "auth_error",
  "bounds_exceeded",
  "redirect_blocked",
  "private_or_local_target",
  "not_config_setting",
  "decode_failed",
]);

/** Classifies an error thrown out of a workbench service or route handler. */
export function classifyThrownError(error: unknown): WorkbenchOutcome {
  if (isTimeoutError(error)) return "timeout";

  const code = normalizeCode(error && typeof error === "object" ? (error as { code?: unknown }).code : undefined);
  const fromCode = outcomeFromErrorCode(code);
  if (fromCode) return fromCode;
  if (code && (CLIENT_ERROR_CODES.has(code) || CLIENT_ERROR_CODE_RE.test(code))) return "client_error";

  // Zod validation failures surface as ZodError when a service parses input.
  if (error && typeof error === "object" && (error as { name?: unknown }).name === "ZodError") return "client_error";

  return "internal_error";
}

/** Classifies the HTTP status of a provider response. */
export function classifyProviderStatus(status: number): ProviderCallOutcome {
  if (status === 429) return "throttled";
  if (status >= 500) return "http_5xx";
  if (status >= 400) return "http_4xx";
  return "ok";
}

/** Classifies an error thrown by a provider call. */
export function classifyProviderError(error: unknown): ProviderCallOutcome {
  return isTimeoutError(error) ? "timeout" : "network_error";
}
