/**
 * Typed error and state union for the SEP-41 conformance feature.
 */

import { defineResearchError, type ResearchState } from "../_kit";

export type Sep41ConformanceErrorKind =
  | "invalid_request"
  | "invalid_contract"
  | "unsupported_network"
  | "provider_unavailable"
  | "spec_unavailable"
  | "response_too_large";

export const Sep41ConformanceError = defineResearchError<Sep41ConformanceErrorKind>("Sep41ConformanceError");
export type Sep41ConformanceError = InstanceType<typeof Sep41ConformanceError>;

/**
 * - `complete`: spec, simulations, and event sampling all succeeded.
 * - `partial`: the contract responded, but some reads or event pages failed.
 * - `unavailable`: the provider could not be reached at all.
 */
export type Sep41ConformanceState = ResearchState;
