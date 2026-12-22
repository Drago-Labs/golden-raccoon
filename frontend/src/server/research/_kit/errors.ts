/**
 * Shared typed failures and report-state unions for research workbenches.
 *
 * A provider that cannot be read is a state, not an exception: the report
 * continues with what is known and says so. Invalid input throws a typed
 * `ResearchError` subclass so callers branch on `code`, not message text.
 */

export const RESEARCH_STATES = ["complete", "partial", "unavailable"] as const;

export type ResearchState = (typeof RESEARCH_STATES)[number];

export const RESEARCH_STATES_WITH_EMPTY = ["complete", "partial", "empty", "unavailable"] as const;

export type ResearchStateWithEmpty = (typeof RESEARCH_STATES_WITH_EMPTY)[number];

export class ResearchError<Code extends string = string> extends Error {
  readonly code: Code;
  readonly details?: unknown;

  constructor(code: Code, message: string, details?: unknown) {
    super(message);
    this.name = "ResearchError";
    this.code = code;
    this.details = details;
  }
}

/**
 * Build a named error class that preserves `instanceof` and `error.name`.
 * Workbenches keep domain-specific code unions; the shape stays shared.
 */
export function defineResearchError<Code extends string>(name: string) {
  return class extends ResearchError<Code> {
    constructor(code: Code, message: string, details?: unknown) {
      super(code, message, details);
      this.name = name;
    }
  };
}

export function isResearchError(error: unknown): error is ResearchError {
  return error instanceof ResearchError;
}

/** A provider either returned an observation or it did not. */
export type ProviderState<T> =
  | { status: "available"; observation: T }
  | { status: "unavailable"; message: string };

export function available<T>(observation: T): ProviderState<T> {
  return { status: "available", observation };
}

export function unavailable<T>(message: string): ProviderState<T> {
  return { status: "unavailable", message };
}
